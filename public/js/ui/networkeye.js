// The Network's logo, small (Jason, 2026-12-26): the eye in the top right corner of the Network section and its
// full-screen cards. It holds still: at this size nobody could see the logo's iris change shape.
// The logo's files: "03 Other Resources/Network Logo (2026-12-26)".
// failed: OBJECTIVE FAILED's magenta.
export function networkEye({ failed = false } = {}) {
  const [white, iris] = failed ? ["#ffd0ea", "#c42a7d"] : ["#b6ffcf", "#22a765"];
  return `<svg class="net-eye" viewBox="8 40 184 120" width="30" height="20" aria-hidden="true" style="display:block;width:30px;height:20px"><path d="M18 100Q100 14 182 100Q100 186 18 100Z" fill="${white}" stroke="${white}" stroke-width="12" stroke-linejoin="round"/><rect x="69" y="69" width="62" height="62" rx="11" fill="${iris}" transform="rotate(45 100 100)"/><rect x="86" y="86" width="28" height="28" rx="6" fill="#04120b"/></svg>`;
}
