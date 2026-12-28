require("dotenv").config();
const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose"); // 新增
const jwt = require("jsonwebtoken");  // 新增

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

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server on ${PORT}`));