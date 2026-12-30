require("dotenv").config();
const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose"); 
const jwt = require("jsonwebtoken");  
const router = express.Router();

const SALT_ROUNDS = 10;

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

//身分驗證
function auth(req, res, next) {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : null;
    if (!token) return res.status(401).json({ error: "請先登入" });

    try {
        req.user = jwt.verify(token, process.env.JWT_SECRET); // 驗證成功，取得 id、username
        next(); // 放行，繼續執行路由
    } catch (err) {
        res.status(401).json({ error: "登入已失效，請重新登入" });
    }
}

//----------帳號管理--------------------
const User_account = mongoose.model("User_account", new mongoose.Schema(
    {
        username: { type: String, required: true, unique: true, trim: true },  // username必須唯一，必填，字串型別，截斷空白
        password: { type: String, required: true }, //store hash    // password必填，字串型別
        administrator: { type: Boolean, required: true, default: false }  //是否為管理員帳號，預設不是管理員
    }
))

// ==========================================
// 1. Create: 一般新帳號註冊 (POST)
// ==========================================
router.post('/register', async (req, res) => {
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
            administrator: false
        });

        await newUser.save();
        res.status(201).json({ message: "註冊成功" });
    } catch (err) {
        res.status(500).json({ error: "伺服器錯誤" });
    }
});

// ==========================================
// [一次性] 管理員註冊路由 (POST)
// ==========================================
router.post('/register-admin-once', async (req, res) => {
    try {
        const existingAdmin = await User_account.findOne({ administrator: true });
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
// 2. Read: 登入並發放 Token (POST)
// ==========================================
router.post('/login', async (req, res) => {
    try {
        const { username, password } = req.body;
        if (!username || !password) {
            return res.status(400).json({ error: "請輸入帳號與密碼" });
        }

        const user = await User_account.findOne({ username });
        if (!user) {
            return res.status(401).json({ error: "帳號或密碼錯誤" });
        }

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
// 3. Update: 修改密碼 (PUT) - 套用 auth
// ==========================================
router.put('/update-password', auth, async (req, res) => {
    try {
        const { oldPassword, newPassword } = req.body;
        if (!oldPassword || !newPassword) {
            return res.status(400).json({ error: "請提供舊密碼與新密碼" });
        }

        const user = await User_account.findById(req.user.id);
        if (!user) {
            return res.status(404).json({ error: "找不到該帳號" });
        }

        const isMatch = await bcrypt.compare(oldPassword, user.password);
        if (!isMatch) {
            return res.status(401).json({ error: "舊密碼不正確" });
        }

        user.password = await bcrypt.hash(newPassword, SALT_ROUNDS);
        await user.save();

        res.status(200).json({ message: "密碼修改成功" });
    } catch (err) {
        res.status(500).json({ error: "伺服器錯誤" });
    }
});

// ==========================================
// 4. Delete: 刪除帳號 (DELETE) - 套用 auth
// ==========================================
router.delete('/delete-account', auth, async (req, res) => {
    try {
        const deletedUser = await User_account.findByIdAndDelete(req.user.id);
        if (!deletedUser) {
            return res.status(404).json({ error: "找不到該帳號" });
        }

        res.status(200).json({ message: "帳號已成功刪除" });
    } catch (err) {
        res.status(500).json({ error: "伺服器錯誤" });
    }
});

module.exports = { router, auth }; // 匯出 auth，方便其他路由檔案共用

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server on ${PORT}`));