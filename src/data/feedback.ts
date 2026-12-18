// Where tester feedback is sent: a Google Form owned by the game's owner.
// The answers land in the form's "Responses" tab (and its spreadsheet).
// While formId or entryMessage is empty, the feedback buttons do not show at all.
//
// To fill these in: open the form, three-dot menu, "Get pre-filled link", type a word in
// every question, "Get link". The link looks like
//   https://docs.google.com/forms/d/e/<formId>/viewform?usp=pp_url&entry.111=...&entry.222=...
// and each entry.NNN is the question whose answer follows it.
export const FEEDBACK = {
  formId: '1FAIpQLSeTiPiw_5SbeRcSt0qdOOUsWBpZVRvQ8ntaTtRrNk0Fj2Q6nw',
  /** the long "what do you think" question */
  entryMessage: '1411676913',
  /** optional: the tester's name */
  entryName: '634757817',
  /** optional: filled in by the game (version, character, floor) */
  entryInfo: '1455404709',
  /** longest message a tester can type */
  maxLength: 2000,
};
