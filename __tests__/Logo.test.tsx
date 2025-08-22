import { render, screen } from '@testing-library/react';
import { Logo } from '../src/components/logo';

describe('Logo', () => {
  it('renders the application name', () => {
    render(<Logo />);
    const headingElement = screen.getByRole('heading', { name: /werfkalender/i });
    expect(headingElement).toBeInTheDocument();
  });

  it('renders the building icon', () => {
    const { container } = render(<Logo />);
    // lucide-react icons are rendered as SVGs. We can check if an SVG is present.
    const svgElement = container.querySelector('svg');
    expect(svgElement).toBeInTheDocument();
    // A more specific test could check for a class name or other attribute on the SVG if needed
    expect(svgElement).toHaveClass('lucide-building2');
  });
});
