import { Badge } from '@chakra-ui/react';

export interface SimulatedBadgeProps {
  label?: string;
}

/**
 * Muted dashed-border badge labelling simulated MVP behaviour.
 * Intentionally avoids brand orange so orange stays reserved for actions.
 */
export function SimulatedBadge({ label = 'SIMULATED' }: SimulatedBadgeProps) {
  return (
    <Badge
      bg="transparent"
      color="sim.badgeFg"
      border="1px dashed"
      borderColor="sim.badgeBorder"
      fontSize="2xs"
      fontWeight="700"
      px={2.5}
      py={0.5}
      borderRadius="full"
      letterSpacing="0.08em"
      textTransform="uppercase"
      whiteSpace="nowrap"
      flexShrink={0}
    >
      {label}
    </Badge>
  );
}
