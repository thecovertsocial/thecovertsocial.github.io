// Study only, excluded from app builds. The caller must supply the approved
// inference transport. No live model is enabled or selected here.
import { labelInstruction, reviewLabel } from "./label-study.js";
import { printedListing } from "./label-reference.js";

export function firebaseReader(model) {
  return async ({ instruction, png }) => {
    const { response } = await model.generateContent(
      [
        { text: instruction },
        { inlineData: { mimeType: "image/png", data: png } },
      ],
      { timeout: 4000 },
    );
    if (
      response.candidates?.length !== 1 ||
      response.candidates[0].finishReason !== "STOP"
    )
      throw Error("Incomplete label");
    return response.text();
  };
}

export function labelExperiment({
  generate,
  recognize,
  find,
  onReject,
  maxRequests = 3,
}) {
  if (!Number.isSafeInteger(maxRequests) || maxRequests < 1)
    throw Error("Invalid study size");
  let remaining = maxRequests,
    busy = false,
    generation = 0;
  const withheld = () => ({ review: true, candidates: [], observations: {} });
  return {
    stop() {
      generation++;
      remaining = 0;
    },
    async read({ consent, rightsCleared, labelOnly, canvas, transcript }) {
      if (
        consent !== true ||
        rightsCleared !== true ||
        labelOnly !== true ||
        busy ||
        remaining <= 0 ||
        typeof transcript !== "string" ||
        !transcript.trim() ||
        transcript.length > 600 ||
        !canvas?.width ||
        !canvas.height ||
        Math.max(canvas.width, canvas.height) > 1100
      )
        return withheld();
      const token = generation;
      busy = true;
      try {
        // Only pixels already shown in the selected area. No file metadata,
        // filename, original image, OCR transcript, collection or user context.
        const image = canvas.toDataURL("image/png");
        if (
          !image.startsWith("data:image/png;base64,") ||
          image.length > 2000000
        )
          return withheld();
        remaining--;
        const response = await generate({
          instruction: labelInstruction,
          png: image.split(",")[1],
        });
        if (token !== generation) return withheld();
        const review = reviewLabel(response, transcript, recognize, onReject);
        const seen = review.observations;
        // Keep the identity check local and independent of any provider's
        // confidence or price. Never return a valuation or a write patch.
        if (
          find &&
          seen.expression &&
          seen.size &&
          (seen.proof || seen.abv) &&
          !seen.releaseYear &&
          !seen.batch &&
          review.candidates.length
        ) {
          const name = seen.brand + " " + seen.expression;
          const match = printedListing({ name }, transcript, find);
          if (match) review.matchedLabel = match.listing.name;
        }
        return review;
      } catch {
        remaining = 0;
        return withheld();
      } finally {
        busy = false;
      }
    },
  };
}
