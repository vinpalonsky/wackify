/** Short enough steps to move the same way at any frame rate. */
const STEP = 1 / 240;
/** After a pause, such as a hidden tab, it goes on from where it was. */
const LONGEST = 0.1;

/** A number that is pulled towards its target. With little damping it wobbles before it rests. */
export class Spring {
  value = 0;
  private velocity = 0;
  private readonly stiffness: number;
  private readonly damping: number;

  constructor(stiffness: number, damping: number) {
    this.stiffness = stiffness;
    this.damping = damping;
  }

  step(target: number, seconds: number) {
    const time = Math.min(Math.max(seconds, 0), LONGEST);
    const steps = Math.ceil(time / STEP);
    for (let i = 0; i < steps; i++) {
      const pull = (target - this.value) * this.stiffness - this.velocity * this.damping;
      this.velocity += (pull * time) / steps;
      this.value += (this.velocity * time) / steps;
    }
    return this.value;
  }

  isResting(target: number) {
    return Math.abs(this.value - target) < 0.001 && Math.abs(this.velocity) < 0.01;
  }

  jump(value: number) {
    this.value = value;
    this.velocity = 0;
  }
}
