/**
 * 帳號驗證與管理路由函式庫 (authRoutes.js)
 * 依賴套件：express, mongoose, bcrypt (或 bcryptjs), jsonwebtoken, dotenv
 * 環境變數：process.env.JWT_SECRET (必填)
 */

require("dotenv").config();
const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const SALT_ROUNDS = 10;  // bcrypt 雜湊強度（數值越大越安全，但計算越慢，10 為業界常見平衡值）

const app = express();
app.use(cors());
app.use(express.json({ limit: "5mb" }));

app.get("/api/health", (req, res) => {
    if (mongoose.connection.readyState !== 1) {
        return res.status(503).json({
            ok: false,
            error: "資料庫尚未連線或目前連線異常",
        });
    }
    res.json({ ok: true });
});

mongoose
    .connect(process.env.MONGODB_URI)
    .then(() => console.log("MongoDB 連線成功"))
    .catch((err) => console.error("MongoDB 連線失敗:", err.message));

// 身分驗證 Middleware (供需要登入的路由共用)
function auth(req, res, next) {
    // 取得 Request Header 中的 Authorization: Bearer <token>
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : null;

    if (!token) {
        return res.status(401).json({ error: "請先登入" });
    }

    try {
        // 驗證 Token 簽章與有效期限，成功後將 payload (id, username, administrator) 存入 req.user
        req.user = jwt.verify(token, process.env.JWT_SECRET);
        next(); // 驗證通過，放行給下一個路由處理函式
    } catch (err) {
        res.status(401).json({ error: "登入已失效，請重新登入" });
    }
}

//---------------帳號管理--------------------
//分為一般帳號和管理員帳號
const User_account = mongoose.model("User_account", new mongoose.Schema(
    {
        username: { type: String, required: true, unique: true, trim: true },  // username必須唯一，必填，字串型別，截斷空白
        password: { type: String, required: true }, //store hash    // password必填，字串型別
        administrator: { type: Boolean, required: true, default: false }  //是否為管理員帳號，預設不是管理員
    }
))


// ==========================================
// 1. Create: 一般新帳號註冊
// 路徑: POST /register
// Body: { username, password }
// ==========================================
app.post('/register', async (req, res) => {
    try {
        const { username, password } = req.body;
        if (!username || !password) {
            return res.status(400).json({ error: "帳號與密碼為必填" });
        }

        const existingUser = await User_account.findOne({ username });
        if (existingUser) {
            return res.status(409).json({ error: "此帳號已被註冊" });
        }

        const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);

        const newUser = new User_account({
            username,
            password: hashedPassword,
            administrator: false  // 強制設為 false，防止前端惡意傳入 true 提權
        });

        await newUser.save();
        res.status(201).json({ message: "註冊成功" });
    } catch (err) {
        res.status(500).json({ error: "伺服器錯誤" });
    }
});

// ==========================================
// [一次性] 管理員註冊路由 (暫不使用，需要時再解除註解或呼叫)
// 路徑: POST /register-admin-once
// Body: { username, password }
// ==========================================
app.post('/register-admin-once', async (req, res) => {
    try {
        const existingAdmin = await User_account.findOne({ administrator: true });
        // 只要資料庫中已存在任一管理員，即鎖定此路由
        if (existingAdmin) {
            return res.status(403).json({ error: "管理員帳號已存在，此路由已鎖定無法再使用" });
        }

        const { username, password } = req.body;
        if (!username || !password) {
            return res.status(400).json({ error: "帳號與密碼為必填" });
        }

        const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);

        const adminUser = new User_account({
            username,
            password: hashedPassword,
            administrator: true
        });

        await adminUser.save();
        res.status(201).json({ message: "管理員帳號建立成功！建議後續將此路由移除或註解。" });
    } catch (err) {
        res.status(500).json({ error: "伺服器錯誤" });
    }
});

// ==========================================
// 2. Read: 使用者登入並核發 JWT
// 路徑: POST /login (實務上避免密碼暴露於 URL，故使用 POST)
// Body: { username, password }
// ==========================================
app.post('/login', async (req, res) => {
    try {
        const { username, password } = req.body;
        if (!username || !password) {
            return res.status(400).json({ error: "請輸入帳號與密碼" });
        }

        const user = await User_account.findOne({ username });
        if (!user) {
            return res.status(401).json({ error: "帳號或密碼錯誤" });
        }

        // 比對明文密碼與資料庫中的 bcrypt 雜湊值
        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(401).json({ error: "帳號或密碼錯誤" });
        }

        // 核發 JWT (期限 3 小時)
        const token = jwt.sign(
            {
                id: user._id,
                username: user.username,
                administrator: user.administrator
            },
            process.env.JWT_SECRET,
            { expiresIn: '3h' }
        );

        res.status(200).json({
            message: "登入成功",
            token,
            user: {
                username: user.username,
                administrator: user.administrator
            }
        });
    } catch (err) {
        res.status(500).json({ error: "伺服器錯誤" });
    }
});

// ==========================================
// 3. Update: 修改密碼 (需通過 auth 驗證)
// 路徑: PUT /update-password
// Header: Authorization: Bearer <token>
// Body: { oldPassword, newPassword }
// ==========================================
app.put('/update-password', auth, async (req, res) => {
    try {
        const { oldPassword, newPassword } = req.body;
        if (!oldPassword || !newPassword) {
            return res.status(400).json({ error: "請提供舊密碼與新密碼" });
        }

        // 使用 Token 解出的 id 查詢，確保使用者只能修改自己的密碼
        const user = await User_account.findById(req.user.id);
        if (!user) {
            return res.status(404).json({ error: "找不到該帳號" });
        }

        // 驗證舊密碼是否正確
        const isMatch = await bcrypt.compare(oldPassword, user.password);
        if (!isMatch) {
            return res.status(401).json({ error: "舊密碼不正確" });
        }

        // 將新密碼重新雜湊並儲存
        user.password = await bcrypt.hash(newPassword, SALT_ROUNDS);
        await user.save();

        res.status(200).json({ message: "密碼修改成功" });
    } catch (err) {
        res.status(500).json({ error: "伺服器錯誤" });
    }
});

// ==========================================
// 4. Delete: 刪除自己的帳號 (需通過 auth 驗證)
// 路徑: DELETE /delete-account
// Header: Authorization: Bearer <token>
// ==========================================
app.delete('/delete-account', auth, async (req, res) => {
    try {
        // 僅刪除 Token 對應的本人帳號
        const deletedUser = await User_account.findByIdAndDelete(req.user.id);
        if (!deletedUser) {
            return res.status(404).json({ error: "找不到該帳號" });
        }

        res.status(200).json({ message: "帳號已成功刪除" });
    } catch (err) {
        res.status(500).json({ error: "伺服器錯誤" });
    }
});

module.exports = { app, auth }; // 匯出 auth，方便其他路由檔案共用

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server on ${PORT}`));