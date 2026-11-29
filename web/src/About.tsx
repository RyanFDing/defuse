import { CONVEX_URL } from "./backend";

export function About() {
  return (
    <article class="card prose">
      <h1>How Defuse keeps answers private</h1>
      <p class="lead">The group can't see your answers. Whoever runs Defuse can. The group page only ever shows places that work for everyone, a vote, and the final plan.</p>

      <h2>Who can see your answers</h2>
      <div class="tablewrap">
        <table class="who">
          <thead>
            <tr><th scope="col"><span class="sr-only">Who</span></th><th scope="col">Your answers</th><th scope="col">The places</th><th scope="col">Votes</th></tr>
          </thead>
          <tbody>
            <tr><th scope="row">You</th><td data-label="Your answers">Yes, and you can change or delete them</td><td data-label="The places">Yes</td><td data-label="Votes">Your own vote</td></tr>
            <tr><th scope="row">The group</th><td data-label="Your answers">No</td><td data-label="The places">Yes: only places that work for everyone, never why</td><td data-label="Votes">No counts. The final plan says if it won a majority</td></tr>
            <tr><th scope="row">The organiser</th><td data-label="Your answers">No. Only how many have answered</td><td data-label="The places">Yes</td><td data-label="Votes">The counts</td></tr>
            <tr><th scope="row">Whoever runs Defuse</th><td data-label="Your answers">Yes. Stored as plain data, not locked so only you can read it</td><td data-label="The places">Yes</td><td data-label="Votes">Yes</td></tr>
          </tbody>
        </table>
      </div>
      <p class="small">So don't put anything in an answer you wouldn't want a stranger to read.</p>

      <h2>Deleted after 7 days</h2>
      <p>Plans and every answer delete themselves 7 days after the plan was made. You can delete your own answers any time; the organiser can delete the whole plan.</p>

      <h2>What Defuse can't hide</h2>
      <ul>
        <li><strong>Small groups.</strong> In a group of two, the places that show up can hint at your answers to the other person. In a group of three, someone might guess. Defuse tells you this before you answer. You choose what to answer. If a question would bother you, skip it; it just won't narrow the places for you.</li>
        <li><strong>Late answers.</strong> If the places change after one person answers late, the group may guess it was them. So places change only after at least two people's answers have changed, only when the organiser asks, and only on the hour, never the moment someone saves. The page never says who or why. An update can also move or remove the shared time, for the same reason.</li>
        <li><strong>Places the organiser adds.</strong> A place the organiser adds by hand only shows up if it works for everyone. An organiser who adds several could learn a little about the group's limits from which ones appear. Defuse allows five per plan and gives the same reply either way.</li>
        <li><strong>The group link.</strong> Anyone who has it can see the places, and can add answers or vote. Share it the way you'd share the group chat. The link the organiser copies opens a small preview page on the backend first (so the chat shows the plan's title and days), so the backend's logs can hold the group link; private links never pass through it.</li>
        <li><strong>What you don't tell it.</strong> Defuse can only filter what you tell it, and venue menus change. For a serious allergy, also tell the group or the place.</li>
        <li><strong>Your phone.</strong> Your private link is saved on this phone so you can come back, and your answers too if you tick "Remember". On a shared computer, delete your answers or clear the site's data when you're done.</li>
      </ul>

      <h2>The check before anything is shown</h2>
      <p>Before anything goes to the group, we check it doesn't include anyone's private answers. If the check can't run, nothing new is shown.</p>

      <p class="small">
        {CONVEX_URL ? "This copy stores plans on Convex (a hosted database)." : "This copy is in sample mode: it has no server, and everything stays in this browser."} The full threat model is in <a href="https://github.com/RyanFDing/defuse/blob/finish/docs/PRIVACY.md" target="_blank" rel="noopener noreferrer">docs/PRIVACY.md</a>. Venue prices, hours and walk times are estimates unless marked otherwise.
      </p>
    </article>
  );
}
