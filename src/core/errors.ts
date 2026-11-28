/** An error whose message is meant for the person using the app. Anything else reaches them as a generic message. */
export class UserError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UserError";
  }
}
