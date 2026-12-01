import { initThemeToggle } from './theme/theme.js';
import { initHome } from './pages/home/home.js';
import { initScrollMotion } from './pages/home/scroll-motion.js';
import { initBackToTop } from './utils/back-to-top.js';
import { initMobileNavigation } from './pages/home/components/mobile-navigation.js';

initThemeToggle();
initMobileNavigation();
initHome();
initScrollMotion();
initBackToTop();
