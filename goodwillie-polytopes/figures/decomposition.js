(() => {
  const figure = document.getElementById("prismatic-decomposition");
  const slider = figure.querySelector("input");
  const cells = figure.querySelectorAll("[data-dx]");
  function draw() {
    const fraction = Number(slider.value) / 100;
    for (const cell of cells) {
      cell.setAttribute("transform", `translate(${fraction * cell.dataset.dx} ${fraction * cell.dataset.dy})`);
    }
    slider.setAttribute("aria-valuetext", fraction === 0 ? "Assembled" :
      fraction === 1 ? "Fully separated" : slider.value + "% separated");
  }
  slider.addEventListener("input", draw);
  draw();
})();
