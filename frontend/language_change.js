let to_Chi_btn = document.getElementById("to_Chi_btn");
let to_Eng_btn = document.getElementById("to_Eng_btn");

to_Chi_btn.addEventListener('click', async() => {
    your_lan = "Chi";
    refresh();
});

to_Eng_btn.addEventListener('click', async() => {
    your_lan = "Eng";
    refresh();
});