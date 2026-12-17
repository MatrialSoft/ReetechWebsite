import { redirect } from "next/navigation";

export default function Admin() {
  redirect("/admin/pedidos?estado=en_revision");
}
