import { Button } from '../../components/Button/Button.js';
import { RowActionsMenu } from './RowActionsMenu.js';
import { IconPlusCircle } from './StockIcons.js';
import type { StockRow, StockRowActions } from './stockRows.js';

type StockActionButtonsProps = {
  row: StockRow;
  actions: StockRowActions;
  className?: string;
  buttonClassName?: string;
};

// "Repor" amarelo na linha crítica e "Movimentar" nas outras, mais o "⋮".
// Os dois abrem o mesmo painel com o produto já escolhido; é nele que se
// troca entre compra, devolução, ajuste e inventário. O nome do produto entra
// no nome acessível (escondido da tela): numa lista de linhas, "Movimentar"
// sozinho não diz de qual produto. O espaço fica fora do texto escondido para
// o nome não sair grudado ("ReporPilha").
export function StockActionButtons({
  row,
  actions,
  className,
  buttonClassName,
}: StockActionButtonsProps) {
  const name = row.product.name;
  return (
    <div className={className}>
      {row.situation === 'critical' ? (
        <Button
          variant="primary"
          icon={<IconPlusCircle />}
          className={buttonClassName}
          onClick={() => actions.onRestock(row)}
        >
          Repor <span className="visually-hidden">{name}</span>
        </Button>
      ) : (
        <Button
          variant="outline"
          className={buttonClassName}
          onClick={() => actions.onMove(row)}
        >
          Movimentar <span className="visually-hidden">{name}</span>
        </Button>
      )}
      <RowActionsMenu
        productName={name}
        onEdit={() => actions.onEdit(row)}
        onShowMovements={() => actions.onShowMovements(row)}
        onChangeMinStock={() => actions.onChangeMinStock(row)}
      />
    </div>
  );
}
