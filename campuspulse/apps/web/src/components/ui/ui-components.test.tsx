import { ChakraProvider } from '@chakra-ui/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { campusPulseSystem } from '../../theme/system';
import {
  CategoryTile,
  DeliveryTimeBadge,
  Lane,
  MealCard,
  OfferBanner,
  OrderTracker,
  PriceTierBadge,
  RestaurantCard,
  SimulatedBadge,
} from './index';

function render(node: React.ReactElement) {
  return renderToStaticMarkup(
    <ChakraProvider value={campusPulseSystem}>
      <MemoryRouter>{node}</MemoryRouter>
    </ChakraProvider>,
  );
}

describe('reusable UI component library', () => {
  it('renders DeliveryTimeBadge with optional label and bold time', () => {
    const html = render(<DeliveryTimeBadge time="8:45 PM" label="Dinner" />);
    expect(html).toContain('Dinner');
    expect(html).toContain('8:45 PM');
    expect(html).toContain('<svg');
  });

  it('renders PriceTierBadge with tier name, price, and locked count', () => {
    const html = render(
      <PriceTierBadge
        tierName="Group 50+"
        pricePerMeal={150}
        lockedCount={68}
      />,
    );
    expect(html).toContain('Group 50+');
    expect(html).toContain('₹150');
    expect(html).toContain('68 locked');
  });

  it('renders OfferBanner with title, subtitle, and cta', () => {
    const html = render(
      <OfferBanner
        title="Unlock ₹125 per meal"
        subtitle="56 more locked meals to go"
        cta={<button type="button">Lock now</button>}
      />,
    );
    expect(html).toContain('Unlock ₹125 per meal');
    expect(html).toContain('56 more locked meals to go');
    expect(html).toContain('Lock now');
  });

  it('renders MealCard states without color-only indicators', () => {
    const includedHtml = render(
      <MealCard
        name="Paneer Thali"
        description="Complete meal"
        price={140}
        isVeg
        allowance={150}
        selected
        state="included"
        onSelect={() => {}}
      />,
    );
    expect(includedHtml).toContain('Veg');
    expect(includedHtml).toContain('Included');
    expect(includedHtml).toContain('Selected');
    expect(includedHtml).toContain('aria-pressed="true"');

    const upgradeHtml = render(
      <MealCard
        name="Chicken Tikka Bowl"
        description="Grilled chicken"
        price={180}
        isVeg={false}
        allowance={150}
        state="upgrade"
      />,
    );
    expect(upgradeHtml).toContain('Non-Veg');
    expect(upgradeHtml).toContain('Upgrade');
    expect(upgradeHtml).toContain('₹30');

    const soldOutHtml = render(
      <MealCard
        name="Chole Kulche"
        description="Sold out item"
        price={125}
        isVeg
        allowance={150}
        state="soldOut"
      />,
    );
    expect(soldOutHtml).toContain('Sold out');
    expect(soldOutHtml).toContain('aria-disabled="true"');
  });

  it('renders RestaurantCard with rating chip, delivery badge, and tier table', () => {
    const html = render(
      <RestaurantCard
        name="Spice Courtyard"
        rating={4.5}
        deliveryTime="8:45 PM"
        capacity={200}
        packaging="Sealed individual"
        tierPrices={[
          { tierLabel: '1–49 locked', pricePerMeal: 160 },
          { tierLabel: '150 locked', pricePerMeal: 125 },
        ]}
      />,
    );
    expect(html).toContain('Spice Courtyard');
    expect(html).toContain('4.5');
    expect(html).toContain('8:45 PM');
    expect(html).toContain('₹160');
    expect(html).toContain('₹125');
  });

  it('renders Lane and CategoryTile', () => {
    const html = render(
      <Lane title="Categories" seeAllHref="/student">
        <CategoryTile label="Thali" variant="thali" />
        <CategoryTile label="Dosa" variant="dosa" />
        <CategoryTile label="Biryani" variant="biryani" />
      </Lane>,
    );
    expect(html).toContain('Categories');
    expect(html).toContain('See all');
    expect(html).toContain('Thali');
    expect(html).toContain('Dosa');
    expect(html).toContain('Biryani');
  });

  it('renders SimulatedBadge without brand orange accent styling', () => {
    const html = render(<SimulatedBadge />);
    expect(html).toContain('SIMULATED');
    expect(html).not.toContain('accent.solid');
  });

  it('renders OrderTracker with all stages and simulated delivery label', () => {
    const html = render(<OrderTracker status="IN_TRANSIT" />);
    expect(html).toContain('Simulated delivery tracking');
    expect(html).toContain('SIMULATED');
    expect(html).toContain('Placed');
    expect(html).toContain('In Transit');
    expect(html).toContain('Delivered to Campus');
    expect(html).toContain('Received');
    expect(html).toContain('aria-current="step"');
  });
});
