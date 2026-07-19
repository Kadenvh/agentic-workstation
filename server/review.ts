export class StaleDiffError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'StaleDiffError';
  }
}

export function applyReviewedDiff(
  currentContent: string | null,
  reviewedOriginal: string,
  proposedContent: string
): string {
  if (currentContent === null) {
    if (reviewedOriginal) {
      throw new StaleDiffError('The reviewed file no longer exists');
    }
    return proposedContent;
  }

  if (!reviewedOriginal || !currentContent.includes(reviewedOriginal)) {
    throw new StaleDiffError('The file changed after this diff was proposed');
  }

  return currentContent.replace(reviewedOriginal, proposedContent);
}
