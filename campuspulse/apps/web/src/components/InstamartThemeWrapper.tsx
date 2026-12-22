import { Box } from '@chakra-ui/react';
import type { ReactNode } from 'react';

/**
 * Route-level theme wrapper activating the Instamart grocery palette
 * (deep blue header + green primary actions) on Pantry/Instamart
 * routes so grocery stays visually distinct from food screens.
 */
export function InstamartThemeWrapper({ children }: { children: ReactNode }) {
  return (
    <Box className="cp-theme-instamart" data-theme-variant="instamart">
      {children}
    </Box>
  );
}
