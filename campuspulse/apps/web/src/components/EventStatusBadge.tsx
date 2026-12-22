import type { EventStatus } from '@campuspulse/shared';
import { Badge, Text } from '@chakra-ui/react';

const STATUS_STYLES: Record<
  EventStatus,
  { bg: string; color: string; borderColor: string; symbol: string }
> = {
  DRAFT: {
    bg: 'status.neutralBg',
    color: 'status.neutralFg',
    borderColor: 'status.neutralBorder',
    symbol: '○',
  },
  OPEN: {
    bg: 'status.infoBg',
    color: 'status.infoFg',
    borderColor: 'status.infoBorder',
    symbol: '◎',
  },
  NEGOTIATING: {
    bg: 'status.infoBg',
    color: 'status.infoFg',
    borderColor: 'status.infoBorder',
    symbol: '⇄',
  },
  LOCKING: {
    bg: 'accent.subtle',
    color: 'fg.link',
    borderColor: 'brand.border',
    symbol: '◷',
  },
  THRESHOLD_REACHED: {
    bg: 'status.successBg',
    color: 'status.successFg',
    borderColor: 'status.successBorder',
    symbol: '✓',
  },
  ORDER_PLACED: {
    bg: 'status.successBg',
    color: 'status.successFg',
    borderColor: 'status.successBorder',
    symbol: '✓',
  },
  IN_TRANSIT: {
    bg: 'status.warningBg',
    color: 'status.warningFg',
    borderColor: 'status.warningBorder',
    symbol: '→',
  },
  RECEIVED: {
    bg: 'status.infoBg',
    color: 'status.infoFg',
    borderColor: 'status.infoBorder',
    symbol: '■',
  },
  DISTRIBUTING: {
    bg: 'accent.subtle',
    color: 'fg.link',
    borderColor: 'brand.border',
    symbol: '▸',
  },
  COMPLETED: {
    bg: 'status.successBg',
    color: 'status.successFg',
    borderColor: 'status.successBorder',
    symbol: '✓',
  },
  CANCELLED: {
    bg: 'status.dangerBg',
    color: 'status.dangerFg',
    borderColor: 'status.dangerBorder',
    symbol: '✕',
  },
  CLOSED_BELOW_THRESHOLD: {
    bg: 'status.dangerBg',
    color: 'status.dangerFg',
    borderColor: 'status.dangerBorder',
    symbol: '⊘',
  },
};

export function EventStatusBadge({ status }: { status: EventStatus }) {
  const style = STATUS_STYLES[status];

  return (
    <Badge
      bg={style.bg}
      color={style.color}
      border="1px solid"
      borderColor={style.borderColor}
      fontSize="2xs"
      fontWeight="semibold"
      px={2}
      py={0.5}
      borderRadius="full"
      letterSpacing="0.03em"
      whiteSpace="nowrap"
      display="inline-flex"
      alignItems="center"
      gap={1}
    >
      <Text as="span" aria-hidden="true">
        {style.symbol}
      </Text>
      {status.replaceAll('_', ' ')}
    </Badge>
  );
}
