import { isBase } from "../bases/isBase";
import { isCanvas } from "../canvas/isCanvas";
import { isImage } from "../images/imageFiles";

export function isNote(path: string): boolean {
  return !isBase(path) && !isImage(path) && !isCanvas(path);
}
