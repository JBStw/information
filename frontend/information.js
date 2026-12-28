let about_me_btn = document.getElementById("about_me_btn");
let experience_btn = document.getElementById("experience_btn");
let service_btn = document.getElementById("service_btn");
let link_btn = document.getElementById("link_btn");
let start_conversation_btn = document.getElementById("start_conversation_btn");

let phone_bar = document.getElementById("phone");
let email_bar = document.getElementById("email");

function refresh() {
    about_me_btn.textContent = language["about_me"][your_lan];
    experience_btn.textContent = language["experience"][your_lan];
    service_btn.textContent = language["service"][your_lan];
    link_btn.textContent = language["link"][your_lan];
    start_conversation_btn.textContent = language["start_conversation"][your_lan];
    phone_bar.textContent = language["phone"][your_lan] + "";
    email_bar.textContent = language["email"][your_lan] + "";
}

refresh();

document.getElementById("about_me_container").scrollIntoView({ behavior: "smooth" });
document.getElementById("about_me_container").animate(
    [
        { opacity: 0, transform: "translateY(40px)" },
        { opacity: 1, transform: "translateY(0)" },
    ],
    { duration: 1000, easing: "ease-out" }
);