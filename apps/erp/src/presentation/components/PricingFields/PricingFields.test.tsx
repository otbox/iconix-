import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { PricingFields } from './PricingFields.js';
import type { PricingErrors, PricingSource } from './pricingForm.js';
import { usePricing } from './usePricing.js';

// Mostra o que o formulário leria do bloco, para o teste conferir o estado.
function Harness({
  source,
  errors,
  readOnly,
  showCost,
}: {
  source?: PricingSource;
  errors?: PricingErrors;
  readOnly?: boolean;
  showCost?: boolean;
}) {
  const pricing = usePricing({ source, sourceKey: 'a' });
  return (
    <>
      <PricingFields
        pricing={pricing}
        errors={errors}
        idPrefix="test"
        readOnly={readOnly}
        showCost={showCost}
      />
      <span data-testid="base">{pricing.resolved.baseCents ?? ''}</span>
      <span data-testid="discount">
        {pricing.resolved.discountPercent ?? ''}
      </span>
    </>
  );
}

const SOURCE: PricingSource = {
  costPrice: 990,
  basePrice: 2090,
  pixDiscountPercent: 5,
};

function summaryOf(term: string) {
  return screen.getByText(term).nextElementSibling as HTMLElement;
}

describe('PricingFields — precificar o produto', () => {
  it('informando o preço final, calcula o markup', async () => {
    const user = userEvent.setup();
    render(<Harness />);

    await user.type(screen.getByLabelText('Preço de custo'), '10,00');
    await user.type(screen.getByLabelText(/Preço no cartão/), '15,00');

    expect(screen.getByLabelText('Markup')).toHaveValue('50');
    expect(screen.getByTestId('base')).toHaveTextContent('1500');
    expect(screen.getByText(/Lucro no cartão:/)).toHaveTextContent(
      /R\$.5,00 \(50,0% sobre o custo\)/,
    );
  });

  it('informando o markup, calcula o preço final', async () => {
    const user = userEvent.setup();
    render(<Harness />);

    await user.type(screen.getByLabelText('Preço de custo'), '10,00');
    await user.type(screen.getByLabelText('Markup'), '85,5');

    expect(screen.getByLabelText(/Preço no cartão/)).toHaveValue('18,55');
    expect(screen.getByTestId('base')).toHaveTextContent('1855');
    // O campo digitado não é reescrito enquanto se digita.
    expect(screen.getByLabelText('Markup')).toHaveValue('85,5');
  });

  it('o último campo digitado manda: mudar o custo recalcula o outro', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.type(screen.getByLabelText('Preço de custo'), '10,00');
    await user.type(screen.getByLabelText('Markup'), '50');
    expect(screen.getByLabelText(/Preço no cartão/)).toHaveValue('15,00');

    // O markup manda: com o custo maior, o preço sobe.
    const cost = screen.getByLabelText('Preço de custo');
    await user.clear(cost);
    await user.type(cost, '20,00');
    expect(screen.getByLabelText(/Preço no cartão/)).toHaveValue('30,00');

    // Digitar o preço passa o comando a ele: o markup sai do preço.
    const price = screen.getByLabelText(/Preço no cartão/);
    await user.clear(price);
    await user.type(price, '25,00');
    expect(screen.getByLabelText('Markup')).toHaveValue('25');
    await user.clear(cost);
    await user.type(cost, '10,00');
    expect(screen.getByLabelText('Markup')).toHaveValue('150');
    expect(price).toHaveValue('25,00');
  });

  it('sem custo, o markup fica desligado e avisa', () => {
    render(<Harness />);

    expect(screen.getByLabelText('Markup')).toBeDisabled();
    expect(
      screen.getByText('Informe o custo para usar o markup.'),
    ).toBeInTheDocument();
  });

  it('mostra o markup negativo e o lucro em vermelho vendendo abaixo do custo', async () => {
    const user = userEvent.setup();
    render(<Harness />);

    await user.type(screen.getByLabelText('Preço de custo'), '10,00');
    await user.type(screen.getByLabelText(/Preço no cartão/), '8,00');

    expect(screen.getByLabelText('Markup')).toHaveValue('-20');
    expect(screen.getByText(/Lucro no cartão:/)).toHaveTextContent(/-R\$.2,00/);
  });

  it('descarta letras no custo, no preço e no markup', async () => {
    const user = userEvent.setup();
    render(<Harness />);

    await user.type(screen.getByLabelText('Preço de custo'), '1a0');
    await user.type(screen.getByLabelText(/Preço no cartão/), '2b0');
    const markup = screen.getByLabelText('Markup');
    await user.clear(markup);
    await user.type(markup, '5x');

    expect(screen.getByLabelText('Preço de custo')).toHaveValue('10');
    expect(screen.getByLabelText('Markup')).toHaveValue('5');
  });
});

describe('PricingFields — desconto no Pix', () => {
  it('abre desligado num produto sem desconto, sem o campo de percentual', () => {
    render(<Harness source={{ ...SOURCE, pixDiscountPercent: 0 }} />);

    expect(screen.getByLabelText('Aplicar desconto no Pix')).not.toBeChecked();
    expect(screen.queryByLabelText(/Desconto \(%\)/)).not.toBeInTheDocument();
    expect(screen.queryByText('Preço no Pix')).not.toBeInTheDocument();
  });

  it('ligar o desconto mostra o campo, e o percentual calcula o Pix, o markup e o lucro', async () => {
    const user = userEvent.setup();
    render(<Harness source={{ ...SOURCE, pixDiscountPercent: 0 }} />);

    await user.click(screen.getByLabelText('Aplicar desconto no Pix'));
    await user.type(screen.getByLabelText(/Desconto \(%\)/), '5');

    expect(summaryOf('Preço no Pix')).toHaveTextContent(/R\$.19,86/);
    expect(summaryOf('Desconto')).toHaveTextContent(/R\$.1,04/);
    // 19,86 sobre o custo de 9,90: lucro de 9,96, ou 100,6%.
    expect(summaryOf('Lucro no Pix')).toHaveTextContent(/R\$.9,96/);
    expect(summaryOf('Markup no Pix')).toHaveTextContent('100,6%');
    expect(screen.getByTestId('discount')).toHaveTextContent('5');
  });

  it('o resumo acompanha o preço e o desconto digitados', async () => {
    const user = userEvent.setup();
    render(<Harness source={SOURCE} />);
    expect(summaryOf('Preço no Pix')).toHaveTextContent(/R\$.19,86/);

    const price = screen.getByLabelText(/Preço no cartão/);
    await user.clear(price);
    await user.type(price, '30,00');
    const discount = screen.getByLabelText(/Desconto \(%\)/);
    await user.clear(discount);
    await user.type(discount, '10');

    expect(summaryOf('Preço no Pix')).toHaveTextContent(/R\$.27,00/);
    expect(summaryOf('Desconto')).toHaveTextContent(/R\$.3,00/);
  });

  it('desligar o desconto zera o percentual e esconde o resumo', async () => {
    const user = userEvent.setup();
    render(<Harness source={SOURCE} />);

    await user.click(screen.getByLabelText('Aplicar desconto no Pix'));

    expect(screen.getByTestId('discount')).toHaveTextContent('0');
    expect(screen.queryByLabelText(/Desconto \(%\)/)).not.toBeInTheDocument();
    expect(screen.queryByText('Preço no Pix')).not.toBeInTheDocument();
  });

  it('o resumo é anunciado como status', () => {
    render(<Harness source={SOURCE} />);

    expect(
      within(screen.getByRole('status')).getByText('Preço no Pix'),
    ).toBeInTheDocument();
  });
});

describe('PricingFields — erros e leitura', () => {
  it('liga cada mensagem ao seu campo', () => {
    render(
      <Harness
        errors={{
          costPrice: 'Erro do custo',
          markup: 'Erro do markup',
          basePrice: 'Erro do preço',
        }}
      />,
    );

    for (const [label, message] of [
      ['Preço de custo', 'Erro do custo'],
      ['Markup', 'Erro do markup'],
      [/Preço no cartão/, 'Erro do preço'],
    ] as const) {
      const field = screen.getByLabelText(label);
      expect(field).toHaveAttribute('aria-invalid', 'true');
      expect(field).toHaveAccessibleDescription(message);
    }
  });

  it('só mostra, sem editar, quando é só leitura', () => {
    render(<Harness source={SOURCE} readOnly showCost={false} />);

    expect(screen.queryByLabelText('Preço de custo')).not.toBeInTheDocument();
    expect(screen.getByLabelText(/Preço no cartão/)).toHaveAttribute(
      'readonly',
    );
    expect(screen.getByLabelText('Aplicar desconto no Pix')).toBeDisabled();
    expect(summaryOf('Preço no Pix')).toHaveTextContent(/R\$.19,86/);
  });

  it('em só leitura mostra o Pix igual ao cartão quando não há desconto', () => {
    render(
      <Harness
        source={{ ...SOURCE, pixDiscountPercent: 0 }}
        readOnly
        showCost={false}
      />,
    );

    expect(summaryOf('Preço no Pix')).toHaveTextContent(/R\$.20,90/);
    expect(summaryOf('Desconto')).toHaveTextContent(/R\$.0,00/);
  });
});
