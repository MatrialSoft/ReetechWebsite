-- Un pedido pasa a "Pagado" solo cuando el servidor confirmó el pago en la API de Mercado Pago.
-- El servidor escribe con service role; una sesión de usuario (aunque sea administrador) no puede
-- marcar un pedido como pagado ni tocar los datos del pago.
create or replace function impedir_pago_manual() returns trigger
language plpgsql as $$
begin
  if current_user in ('authenticated', 'anon') then
    if new.estado = 'pagado' and old.estado is distinct from 'pagado' then
      raise exception 'Solo el servidor puede marcar un pedido como pagado' using errcode = '42501';
    end if;
    if new.mp_payment_id is distinct from old.mp_payment_id
       or new.pagado_en is distinct from old.pagado_en
       or new.total is distinct from old.total then
      raise exception 'Los datos del pago y el total no se editan desde el panel' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

create trigger pedidos_impedir_pago_manual
  before update on pedidos
  for each row execute function impedir_pago_manual();
