import { clientFor, publicClient } from '../clients/index.js';

// Name, logo and colours for the sign-in screen. Chosen by web address, so one deployment serves every client.
export default function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  return res.status(200).json(publicClient(clientFor(req)));
}
