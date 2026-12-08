import { Link } from 'react-router-dom';

export function LandingPage() {
  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col justify-between bg-[#F6F6F9] px-5 py-8">
      <div className="space-y-6">
        <div className="flex flex-col items-center text-center">
          <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#EDE9FE] text-3xl shadow-sm">
            🐷
          </div>
          <span className="text-xs font-semibold tracking-wider text-[#5B21B6] uppercase">Mi Paga</span>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#111827]">
            Tu paga clara y con premio por ahorrar
          </h1>
          <p className="mt-2 text-sm text-[#4B5563]">
            Sin apuntar gastos ni usar bancos. Solo ves tu paga, lo que te queda y el bonus que ganas.
          </p>
        </div>

        <div className="space-y-3">
          {[
            { n: 1, title: 'Recibes tu paga', desc: 'Tus padres fijan el importe y la fecha.', bg: 'bg-[#EDE9FE] text-[#5B21B6]' },
            { n: 2, title: 'Apuntas lo que te queda', desc: 'Antes del siguiente cobro, dices cuánto ahorraste.', bg: 'bg-[#EDE9FE] text-[#5B21B6]' },
            { n: 3, title: 'Ganas un bonus extra', desc: 'Tu ahorro suma un porcentaje extra a tu paga.', bg: 'bg-[#D1FAE5] text-[#047857]' },
          ].map((step) => (
            <div key={step.n} className="flex items-start gap-3 rounded-2xl bg-white p-4 shadow-xs">
              <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${step.bg}`}>
                {step.n}
              </div>
              <div>
                <h2 className="text-sm font-semibold text-[#111827]">{step.title}</h2>
                <p className="text-xs text-[#6B7280]">{step.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-8 space-y-3">
        <Link
          to="/login?mode=child"
          className="block w-full rounded-full bg-[#5B21B6] py-3.5 text-center text-sm font-semibold text-white shadow-sm hover:bg-[#4C1D95]"
        >
          Entrar a mi familia
        </Link>
        <Link
          to="/crear-familia"
          className="block w-full rounded-full bg-[#EDE9FE] py-3.5 text-center text-sm font-semibold text-[#5B21B6] hover:bg-[#DDD6FE]"
        >
          Soy padre/madre · Crear familia
        </Link>
        <Link
          to="/login?mode=parent"
          className="block w-full py-2 text-center text-xs font-semibold text-[#6B7280] hover:text-[#111827]"
        >
          Ya tengo familia · Iniciar sesión
        </Link>
      </div>
    </div>
  );
}
