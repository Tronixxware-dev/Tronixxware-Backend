// The Spin & Win wheel. One entry = one slice, in the order they are drawn
// around the wheel (clockwise from the top). Everyone who spins WINS
// something, so there is no "try again" slice. Edit freely:
//   - label  : text printed on the slice (keep it short, two words at most)
//   - type   : gift | amount | percent | delivery   (only affects wording)
//   - weight : how likely it is. Only the proportions matter: a slice with
//              weight 20 comes up twice as often as one with weight 10.
//              The same prize can appear on several slices (it then simply
//              gets the combined chance).
//   - detail : the sentence shown to the winner
// If you add or remove slices the wheel on the website adjusts by itself.

const SLICES = [
  { id: 'pouch1', label: 'PHONE POUCH', type: 'gift', weight: 22, detail: 'A free phone pouch' },
  { id: 'cord1', label: 'CHARGING CORD', type: 'gift', weight: 18, detail: 'A free charging cord' },
  { id: 'charger', label: 'CHARGER', type: 'gift', weight: 12, detail: 'A free charger' },
  { id: 'earbuds', label: 'EARBUDS', type: 'gift', weight: 6, detail: 'A free pair of earbuds' },
  { id: 'pouch2', label: 'PHONE POUCH', type: 'gift', weight: 22, detail: 'A free phone pouch' },
  { id: 'cord2', label: 'CHARGING CORD', type: 'gift', weight: 14, detail: 'A free charging cord' },
  { id: 'n5k', label: '₦5,000 OFF', type: 'amount', value: 5000, weight: 4, detail: '₦5,000 off your next purchase' },
  { id: 'guard', label: 'SCREEN GUARD', type: 'gift', weight: 6, detail: 'A free screen guard' },
];

// How many days a won prize can be collected for after the spin.
const VALID_DAYS = 7;

// How many days a spin code stays usable after the admin creates it.
const PASS_VALID_DAYS = 30;

module.exports = { SLICES, VALID_DAYS, PASS_VALID_DAYS };
