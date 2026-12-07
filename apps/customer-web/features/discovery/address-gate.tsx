"use client";

import { Button, Input } from "@deliup/ui";
import { digitsOnly, maskCep } from "@deliup/utils";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { saveDiscoveryLocation } from "@/server/location";

export function AddressGate({ label }: { label?: string }) {
  const router = useRouter();
  const [cep, setCep] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  return (
    <form
      id="endereco"
      className="grid max-w-xl gap-3"
      onSubmit={async (event) => {
        event.preventDefault();
        const digits = digitsOnly(cep);
        if (digits.length !== 8) {
          setError("Informe um CEP com 8 dígitos.");
          return;
        }
        setPending(true);
        setError(null);
        let place = maskCep(digits);
        try {
          const response = await fetch(`https://viacep.com.br/ws/${digits}/json/`);
          const data = (await response.json()) as { erro?: boolean; logradouro?: string; localidade?: string };
          if (!data.erro && data.localidade) {
            place = data.logradouro ? `${data.logradouro}, ${data.localidade}` : data.localidade;
          }
        } catch {
          place = maskCep(digits);
        }
        const result = await saveDiscoveryLocation(digits, place);
        setPending(false);
        if (!result.ok) {
          setError(result.message);
          return;
        }
        router.refresh();
      }}
    >
      <label htmlFor="cep" className="text-sm font-semibold text-white">
        CEP de entrega
      </label>
      <Input
        id="cep"
        inputMode="numeric"
        autoComplete="postal-code"
        placeholder="00000-000"
        value={cep}
        onChange={(event) => setCep(maskCep(event.target.value))}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? "cep-erro" : "cep-ajuda"}
        className="bg-white text-ink"
      />
      {error ? (
        <p id="cep-erro" className="text-sm font-medium text-red-100">
          {error}
        </p>
      ) : null}
      <p id="cep-ajuda" className="text-sm text-white/80">
        Usamos o CEP para achar lojas. A entrega só é confirmada no checkout.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" loading={pending}>
          Ver restaurantes
        </Button>
        {label ? <p className="text-sm text-white/80">Buscando em {label}</p> : null}
      </div>
    </form>
  );
}
