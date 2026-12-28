const targets = {
    about_me_btn: "about_me_container",
    experience_btn: "experience_container",
    service_btn: "service_container",
    link_btn: "link_container",
};

// 平滑捲動 + 區塊淡入上移
Object.entries(targets).forEach(([btnId, sectionId]) => {
    document.getElementById(btnId).addEventListener("click", () => {
        const section = document.getElementById(sectionId);
        section.scrollIntoView({ behavior: "smooth" });
        section.animate(
            [
                { opacity: 0, transform: "translateY(40px)" },
                { opacity: 1, transform: "translateY(0)" },
            ],
            { duration: 1000, easing: "ease-out" }
        );
    });
});

// 開始對話：跳轉
document.getElementById("start_conversation_btn").addEventListener("click", () => {
    window.open('conversation.html', '_blank', 'noopener,noreferrer');
});