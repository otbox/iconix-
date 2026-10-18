import { Button } from '../../components/Button/Button.js';
import { RowActionsMenu } from './RowActionsMenu.js';
import { IconPlus, IconPlusCircle } from './StockIcons.js';
import type { StockRow, StockRowActions } from './stockRows.js';

type StockActionButtonsProps = {
  row: StockRow;
  actions: StockRowActions;
  className?: string;
  buttonClassName?: string;
};

// "Repor" amarelo na linha crítica e "+ Entrada" nas outras, "Ajuste" e o
// "⋮". O nome do produto entra no nome acessível (escondido da tela): numa
// lista de linhas, "Ajuste" sozinho não diz de qual produto. O espaço fica
// fora do texto escondido para o nome não sair grudado ("ReporPilha").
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
          icon={<IconPlus />}
          className={buttonClassName}
          onClick={() => actions.onEntry(row)}
        >
          Entrada <span className="visually-hidden">{`de ${name}`}</span>
        </Button>
      )}
      <Button
        variant="tonal"
        className={buttonClassName}
        onClick={() => actions.onAdjust(row)}
      >
        Ajuste <span className="visually-hidden">{`de ${name}`}</span>
      </Button>
      <RowActionsMenu
        productName={name}
        onEdit={() => actions.onEdit(row)}
        onShowMovements={() => actions.onShowMovements(row)}
        onChangeMinStock={() => actions.onChangeMinStock(row)}
      />
    </div>
  );
}
