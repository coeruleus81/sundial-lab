import { Router } from 'express';
import { PLANETS, CITIES } from '../../physics/constants.js';

const r = Router();
r.get('/', (req, res) => res.json({ planets: PLANETS, cities: CITIES }));
export default r;
