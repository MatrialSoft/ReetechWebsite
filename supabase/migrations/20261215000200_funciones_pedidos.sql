-- Alta y reenvío de pedidos en una sola transacción (pedido + lista de jugadores).
-- Solo la usa el servidor (service role) después de recalcular el total.

create or replace function guardar_pedido(p_pedido jsonb, p_jugadores jsonb, p_pedido_id uuid default null)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_id uuid := p_pedido_id;
begin
  if v_id is null then
    insert into pedidos (
      usuario_id, equipo_id, diseno_jugador_id, diseno_arquero_id, copia_disenos, tela_id, total, estado,
      nombre_cliente, apellido_cliente, email_cliente, nombre_equipo, telefono, localidad
    ) values (
      (p_pedido ->> 'usuario_id')::uuid,
      (p_pedido ->> 'equipo_id')::uuid,
      (p_pedido ->> 'diseno_jugador_id')::uuid,
      nullif(p_pedido ->> 'diseno_arquero_id', '')::uuid,
      p_pedido -> 'copia_disenos',
      (p_pedido ->> 'tela_id')::uuid,
      (p_pedido ->> 'total')::numeric,
      'en_revision',
      p_pedido ->> 'nombre_cliente',
      p_pedido ->> 'apellido_cliente',
      p_pedido ->> 'email_cliente',
      p_pedido ->> 'nombre_equipo',
      p_pedido ->> 'telefono',
      p_pedido ->> 'localidad'
    ) returning id into v_id;
  else
    update pedidos set
      diseno_jugador_id = (p_pedido ->> 'diseno_jugador_id')::uuid,
      diseno_arquero_id = nullif(p_pedido ->> 'diseno_arquero_id', '')::uuid,
      copia_disenos = p_pedido -> 'copia_disenos',
      tela_id = (p_pedido ->> 'tela_id')::uuid,
      total = (p_pedido ->> 'total')::numeric,
      telefono = p_pedido ->> 'telefono',
      localidad = p_pedido ->> 'localidad',
      estado = 'en_revision',
      aprobado_en = null,
      mp_preference_id = null
    where id = v_id and usuario_id = (p_pedido ->> 'usuario_id')::uuid
      and estado in ('en_revision', 'cambios_pedidos', 'aprobado_pendiente_pago');
    if not found then
      raise exception 'El pedido no se puede modificar en su estado actual';
    end if;
    delete from pedido_jugadores where pedido_id = v_id;
  end if;

  insert into pedido_jugadores (pedido_id, tipo, nombre, numero, talle_camiseta, talle_short, precio_unitario, orden)
  select v_id,
         (j ->> 'tipo')::tipo_diseno,
         j ->> 'nombre',
         (j ->> 'numero')::int,
         j ->> 'talle_camiseta',
         j ->> 'talle_short',
         (j ->> 'precio_unitario')::numeric,
         (ord - 1)::int
  from jsonb_array_elements(p_jugadores) with ordinality as t (j, ord);

  return v_id;
end;
$$;

revoke execute on function guardar_pedido(jsonb, jsonb, uuid) from public, anon, authenticated;
grant execute on function guardar_pedido(jsonb, jsonb, uuid) to service_role;

-- Las funciones internas tampoco se exponen a clientes sin sesión.
revoke execute on function contar_subidas_recientes() from public, anon;
grant execute on function contar_subidas_recientes() to authenticated;
