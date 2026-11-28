export function Landing() {
  return (
    <div class="landing">
      <section class="hero">
        <h1>Plan the meetup. Keep the awkward part private.</h1>
        <p class="lead">One link for your group chat. Everyone says privately what to plan around: budget, food, time. The group only sees places that work for everyone.</p>
        <div class="row">
          <a class="btn primary big" href="#/new">Start a plan</a>
          <a class="btn" href="#/sample">See a sample</a>
        </div>
        <p class="small">Near UC Berkeley campus only, for now. No account, no app.</p>
      </section>
      <ol class="steps">
        <li><strong>Start a plan</strong> and paste the link in your group chat.</li>
        <li><strong>Everyone answers privately</strong> on their own phone. Nobody else in the group sees your answers.</li>
        <li><strong>The group votes</strong> on places that already fit everyone, and gets a calendar file.</li>
      </ol>
      <p><a href="#/sim">See Defuse in a group chat (simulator)</a>: the same planner as a bot you add to the chat, which asks each person privately.</p>
      <p class="small">Nobody has to announce their budget or the foods they skip, and the page never says why a place is or isn't on the list. For a serious allergy, still tell the group or the place: Defuse can only filter what you tell it.</p>
    </div>
  );
}
