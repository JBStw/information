let about_me_btn = document.getElementById("about_me_btn");
let experience_btn = document.getElementById("experience_btn");
let service_btn = document.getElementById("service_btn");
let link_btn = document.getElementById("link_btn");
let start_conversation_btn = document.getElementById("start_conversation_btn");

let phone_bar = document.getElementById("phone");
let email_bar = document.getElementById("email");

function refresh() {
    about_me_btn.textContent = language[your_lan]["about_me"];
    experience_btn.textContent = language[your_lan]["experience"];
    service_btn.textContent = language[your_lan]["service"];
    link_btn.textContent = language[your_lan]["link"];
    start_conversation_btn.textContent = language[your_lan]["start_conversation"];
    phone_bar.textContent = language[your_lan]["phone"] + "";
    email_bar.textContent = language[your_lan]["email"] + "";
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