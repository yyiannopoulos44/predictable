import { GRID_SIDE } from './photoReview'
import type { PhotoSubmission } from './types'

/**
 * The browser half of reviewing a photo: open the file, shrink it to the
 * grid, and hand the reviewer plain numbers.
 *
 * It is separate from `photoReview` on purpose. Decoding needs a canvas and
 * a document; judging needs neither, and keeping them apart means the rules
 * that decide whether a quest counts can be read and checked without a
 * browser anywhere near them. It also means the day a model takes over, the
 * thing being replaced is the half with no DOM in it.
 *
 * Nothing here keeps the picture. What leaves this file is sixty-four
 * numbers, a size and a date — not enough to reconstruct anybody's
 * photograph, which matters because a verdict's detail lines end up on
 * screen.
 */
export async function readPhoto(file: File): Promise<PhotoSubmission> {
  const base = {
    name: file.name,
    // The file's own timestamp. A camera roll picture carries the day it was
    // taken; a file saved today carries today.
    takenAt: file.lastModified || Date.now(),
  }

  let image: HTMLImageElement
  try {
    image = await decode(file)
  } catch {
    // A renamed text file, a corrupt download, a format this browser will not
    // open. The reviewer is told the truth and fails it on the first check.
    return { ...base, width: 0, height: 0, grid: [] }
  }

  const canvas = document.createElement('canvas')
  canvas.width = GRID_SIDE
  canvas.height = GRID_SIDE
  const ctx = canvas.getContext('2d')
  if (!ctx)
    return {
      ...base,
      width: image.naturalWidth,
      height: image.naturalHeight,
      grid: [],
    }

  // Drawing the whole picture into an 8x8 box is the downsample: the browser
  // averages every pixel that lands in a cell, which is exactly what the
  // grid is supposed to be.
  ctx.drawImage(image, 0, 0, GRID_SIDE, GRID_SIDE)
  const { data } = ctx.getImageData(0, 0, GRID_SIDE, GRID_SIDE)

  const grid: number[] = []
  for (let i = 0; i < data.length; i += 4) {
    // Rec. 601 luma: green carries most of what the eye reads as brightness.
    grid.push(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2])
  }

  URL.revokeObjectURL(image.src)
  return {
    ...base,
    width: image.naturalWidth,
    height: image.naturalHeight,
    grid,
  }
}

function decode(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error(`${file.name} is not an image this browser can open`))
    }
    image.src = url
  })
}
