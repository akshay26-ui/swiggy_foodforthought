import { Box, Text } from '@chakra-ui/react';
import { Clock } from 'lucide-react';

export interface DeliveryTimeBadgeProps {
  time: string;
  label?: string;
}

/**
 * Full-radius pill displaying a meal delivery time with a Lucide clock icon.
 */
export function DeliveryTimeBadge({ time, label }: DeliveryTimeBadgeProps) {
  return (
    <Box
      as="span"
      display="inline-flex"
      alignItems="center"
      gap={1.5}
      bg="pill.timeBg"
      color="fg.default"
      borderRadius="full"
      px={2.5}
      py={1}
      fontSize="xs"
      lineHeight="1.2"
      whiteSpace="nowrap"
    >
      <Clock size={13} strokeWidth={2.25} aria-hidden="true" />
      {label && (
        <Text as="span" color="fg.muted" fontWeight="500">
          {label}
        </Text>
      )}
      <Text as="span" fontWeight="700" fontVariantNumeric="tabular-nums">
        {time}
      </Text>
    </Box>
  );
}
