// Datos de ejemplo para probar la app en modo demo.
import { db } from '@/lib/db';
import { NO_REPORT, addDays, mondayOf } from '@/lib/helpers';

export async function seedDemo() {
  await db.insert('workout_templates', [
    { name: 'Rodaje suave', type: 'rodaje', distance_km: 8, duration_min: null, intensity: 'Z2', notes: 'Conversacional, sin mirar el reloj.' },
    { name: 'Fondo largo', type: 'fondo', distance_km: 16, duration_min: null, intensity: 'Z2', notes: 'Hidratación cada 30 min.' },
    { name: 'Pasadas 6×1000', type: 'pasadas', distance_km: 10, duration_min: null, intensity: 'Ritmo 10K', notes: "2 km de calentamiento, 6×1000 con 2' de pausa trotando, 2 km suaves." },
    { name: 'Tempo 20 min', type: 'tempo', distance_km: null, duration_min: 45, intensity: 'Z3-Z4', notes: "15' entrada en calor + 20' a ritmo umbral + 10' suaves." },
    { name: 'Fuerza tren inferior', type: 'fuerza', distance_km: null, duration_min: 40, intensity: null, notes: 'Sentadillas, estocadas, puente de glúteo, core.' },
    { name: 'Rodillo / bici Z2', type: 'bici', distance_km: null, duration_min: 60, intensity: 'Z2', notes: null },
  ]);

  const [ana, martin, lucia] = await db.insert('athletes', [
    { name: 'Ana Pereira', phone: '099 123 456', sport: 'running', level: 'intermedio', notes: 'Entrena martes, jueves y fin de semana. Cuidar rodilla derecha.', active: true, athlete_notes: 'Llevá agua en los fondos de más de 12 km. Si la rodilla molesta, cortá y avisame.', user_id: null, invite_code: null, invited_at: null },
    { name: 'Martín Suárez', phone: '098 765 432', sport: 'triatlon', level: 'avanzado', notes: 'Nada lunes y miércoles en el club.', active: true, athlete_notes: null, user_id: null, invite_code: null, invited_at: null },
    { name: 'Lucía Fernández', phone: '091 222 333', sport: 'running', level: 'principiante', notes: 'Empezó en septiembre.', active: true, athlete_notes: null, user_id: null, invite_code: null, invited_at: null },
  ]);
  await db.insert('athletes', [
    { name: 'Diego Rodríguez', phone: '094 555 666', sport: 'ciclismo', level: 'intermedio', notes: null, active: true, athlete_notes: null, user_id: null, invite_code: null, invited_at: null },
  ]);

  const monday = mondayOf();
  await db.insert('goals', [
    { athlete_id: ana.id, name: '10K Montevideo', date: addDays(monday, 40), target: 'bajar de 50 min', notes: null, done: false },
    { athlete_id: martin.id, name: 'Triatlón Punta del Este', date: addDays(monday, 75), target: 'terminar fuerte la carrera a pie', notes: null, done: false },
    { athlete_id: lucia.id, name: 'Primeros 5K', date: addDays(monday, 20), target: 'correr sin parar', notes: null, done: false },
  ]);

  // La semana pasada de Ana ya enviada, para probar "Copiar semana anterior".
  const [prev] = await db.insert('week_plans', [{ athlete_id: ana.id, week_start: addDays(monday, -7), notes: null, sent_at: new Date().toISOString() }]);
  const base = { ...NO_REPORT, plan_id: prev.id };
  const done = (feeling: number, extra: object = {}) => ({ completed: true, feeling, reported_at: new Date().toISOString(), ...extra });
  await db.insert('plan_items', [
    { ...base, ...done(4, { done_km: 10, feedback: 'Me costaron las últimas dos.' }), day: 1, position: 0, type: 'pasadas', title: 'Pasadas 6×1000', distance_km: 10, duration_min: null, intensity: 'Ritmo 10K', notes: "2' de pausa trotando" },
    { ...base, ...done(5), day: 3, position: 0, type: 'rodaje', title: 'Rodaje suave', distance_km: 8, duration_min: null, intensity: 'Z2', notes: null },
    { ...base, completed: false, skip_reason: 'Trabajo o estudio', feedback: 'Salí tarde de la oficina.', reported_at: new Date().toISOString(), day: 3, position: 1, type: 'fuerza', title: 'Fuerza tren inferior', distance_km: null, duration_min: 30, intensity: null, notes: null },
    { ...base, ...done(2, { done_km: 14, done_min: 82, feedback: 'Mucho viento en la rambla.' }), day: 5, position: 0, type: 'fondo', title: 'Fondo largo', distance_km: 14, duration_min: null, intensity: 'Z2', notes: 'Rambla' },
  ]);

  // Martín: escrito como en WhatsApp, de lunes a lunes (el lunes siguiente está en la semana que viene)
  const [cur, next] = await db.insert('week_plans', [
    { athlete_id: martin.id, week_start: monday, notes: null, sent_at: null },
    { athlete_id: martin.id, week_start: addDays(monday, 7), notes: null, sent_at: null },
  ]);
  const free = (plan_id: string, day: number, position: number, type: string, title: string, extra: Partial<{ distance_km: number; duration_min: number; intensity: string; notes: string }> = {}) => ({
    plan_id, day, position, type, title, distance_km: null, duration_min: null, intensity: null, notes: null, ...NO_REPORT, ...extra,
  });
  await db.insert('plan_items', [
    free(cur.id, 0, 0, 'natacion', 'Natación'),
    free(cur.id, 0, 1, 'fuerza', 'Gim carga baja', { intensity: 'Carga baja' }),
    free(cur.id, 1, 0, 'bici', "35' bici spinning", { duration_min: 35 }),
    free(cur.id, 2, 0, 'rodaje', '8k Running a z2 de limpieza', { distance_km: 8, intensity: 'Z2' }),
    free(cur.id, 3, 0, 'natacion', 'Nado'),
    free(cur.id, 3, 1, 'fuerza', 'Gim tren superior carga baja', { intensity: 'Carga baja' }),
    free(cur.id, 4, 0, 'clase', 'Km'),
    free(cur.id, 6, 0, 'pasadas', '15k de corrida continua ritmo z2', { distance_km: 15, intensity: 'Z2', notes: 'Con 3k en z3 divididos en 3x1, separados por 1k z2' }),
    free(next.id, 0, 0, 'bici', 'Bici más natación ritmo medio a intenso'),
  ]);
}
