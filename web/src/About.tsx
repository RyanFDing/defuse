import { CONVEX_URL } from "./backend";

export function About() {
  return (
    <article class="card prose">
      <h1>How Defuse keeps answers private</h1>
      <p class="lead">Each person answers on their own phone. The group page only ever shows places that work for everyone, a vote, and the final plan.</p>

      <h2>Who sees what</h2>
      <ul>
        <li><strong>You</strong> see and change your own answers, from this phone or your private link.</li>
        <li><strong>The group</strong>, including the organiser, sees the places, the time, the votes and the final plan. No names next to answers, no budgets, no counts of who needed what, nothing about what was left out.</li>
        <li><strong>The organiser</strong> also sees how many people have answered, and whether answers changed since the places were shown, not who or what.</li>
        <li><strong>The site's operator</strong>, whoever runs this copy of Defuse, can read answers in its database. Nothing is encrypted so that only you can read it. Don't put anything in a note you wouldn't want a stranger to read.</li>
      </ul>

      <h2>What Defuse can't hide</h2>
      <ul>
        <li><strong>Small groups.</strong> With two people, the places that show up can tell the other person about your answers. With three, someone can sometimes guess. Defuse tells you before you answer.</li>
        <li><strong>Late answers.</strong> If the places change after one person answers late, the group may guess it was them. Places only change when the organiser taps "Update places", never the moment someone saves.</li>
        <li><strong>Places the organiser adds.</strong> A place the organiser adds by hand only shows up if it works for everyone. An organiser who adds several could learn a little about the group's limits from which ones appear. Defuse allows five per plan and gives the same reply either way.</li>
        <li><strong>The group link.</strong> Anyone who has it can see the places and the votes, and can add answers or vote. Share it the way you'd share the group chat.</li>
        <li><strong>What you don't tell it.</strong> Defuse can only filter what you tell it, and venue menus change. For a serious allergy, also tell the group or the place.</li>
        <li><strong>Your phone.</strong> Your private link is saved on this phone so you can come back. On a shared computer, delete your answers or clear the site's data when you're done.</li>
      </ul>

      <h2>Deleting</h2>
      <p>Plans and every answer delete themselves 7 days after the plan was made. You can delete your own answers any time; the organiser can delete the whole plan.</p>

      <h2>The check before anything is shown</h2>
      <p>Before anything goes to the group, we check it doesn't include anyone's private answers. If the check can't run, nothing new is shown.</p>

      <p class="small">
        {CONVEX_URL ? "This copy stores plans on Convex (a hosted database)." : "This copy is in sample mode: it has no server, and everything stays in this browser."} The full threat model is in <a href="https://github.com/RyanFDing/defuse/blob/finish/docs/PRIVACY.md" target="_blank" rel="noopener noreferrer">docs/PRIVACY.md</a>. Venue prices, hours and walk times are estimates unless marked otherwise.
      </p>
    </article>
  );
}
