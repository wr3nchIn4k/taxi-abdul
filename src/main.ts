import '@fontsource-variable/anybody/wdth.css';
import '@fontsource-variable/figtree/wght.css';
import '@fontsource-variable/doto/wght.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/sections.css';
import { initWord } from './motion/word';
import { initVan } from './motion/van';
import { initRoads } from './motion/road';
import { initStatement, initMeter } from './motion/reveal';
import { initCard } from './motion/card';
import { initReviews } from './motion/reviews';
import { initMenu } from './motion/menu';
import { initTrip } from './trip';

// Cada módulo va por libre: si uno peta, los demás siguen y la web se lee igual.
for (const init of [initMenu, initWord, initVan, initRoads, initStatement, initMeter, initCard, initReviews, initTrip]) {
  try {
    init();
  } catch (e) {
    console.error(e);
  }
}
