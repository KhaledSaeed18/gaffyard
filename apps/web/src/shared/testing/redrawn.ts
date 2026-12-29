/**
 * React may need several frames for a change that nothing has pressed or typed. For a test whose clock
 * stands still: frames go on without it, and unlike `expect.poll` this leaves it alone.
 */
export async function redrawn(): Promise<void> {
  for (let frame = 0; frame < 10; frame += 1) {
    await new Promise((resolve) => requestAnimationFrame(resolve));
  }
}
