// Decode on demand. Re-encoding a selected rectangle drops the source metadata.
// The crop is used for one local scan and never replaces the collection photo.
export function labelFocus(container, photo, scan, maxEdge = 1100) {
  if (!/^data:image\/(jpeg|webp|png);base64,/.test(photo)) return;
  const panel = document.createElement("details");
  panel.className = "label-focus";
  panel.innerHTML = `<summary>Focus on part of the label</summary>
    <p>Keep the brand and bottle name in the frame. Your saved photo stays whole.</p>
    <canvas aria-label="Label area to read"></canvas>
    <label>Width<input type="range" min="15" max="100" value="90"></label>
    <label>Height<input type="range" min="15" max="100" value="60"></label>
    <label>Across<input type="range" min="0" max="100" value="50"></label>
    <label>Down<input type="range" min="0" max="100" value="50"></label>
    <button disabled type="button">Read this area</button>`;
  container.append(panel);
  const canvas = panel.querySelector("canvas");
  const submit = panel.querySelector("button");
  const inputs = [...panel.querySelectorAll("input")];
  let image;
  function draw() {
    if (!image?.naturalWidth) return;
    const [width, height, x, y] = inputs.map((i) => i.valueAsNumber / 100);
    const w = Math.max(1, Math.round(image.naturalWidth * width));
    const h = Math.max(1, Math.round(image.naturalHeight * height));
    const scale = Math.min(1, maxEdge / Math.max(w, h));
    canvas.width = Math.max(1, Math.round(w * scale));
    canvas.height = Math.max(1, Math.round(h * scale));
    canvas
      .getContext("2d")
      .drawImage(
        image,
        Math.round((image.naturalWidth - w) * x),
        Math.round((image.naturalHeight - h) * y),
        w,
        h,
        0,
        0,
        canvas.width,
        canvas.height,
      );
    submit.disabled = false;
  }
  panel.oninput = (e) => {
    e.stopPropagation();
    draw();
  };
  panel.ontoggle = async () => {
    if (!panel.open) {
      image = null;
      canvas.width = canvas.height = 0;
      submit.disabled = true;
      return;
    }
    const current = new Image();
    image = current;
    current.src = photo;
    try {
      await current.decode();
      if (current === image && panel.isConnected) {
        draw();
        panel.scrollIntoView({ block: "start" });
      }
    } catch {
      if (current === image)
        panel.querySelector("p").textContent =
          "Try a new photo or type the name.";
    }
  };
  submit.onclick = () => {
    if (!panel.isConnected || !panel.open || submit.disabled) return;
    const crop = canvas.toDataURL("image/png");
    panel.open = false;
    scan(crop);
  };
}
