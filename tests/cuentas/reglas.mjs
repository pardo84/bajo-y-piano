// Comprueba las reglas de seguridad de Firestore con el simulador oficial. Uso: node tests/cuentas/reglas.mjs
import { limpia, persona, get, pon, quita, commit } from './base.mjs';
let mal = 0, n = 0;
const si = async (t, r) => { n++; const x = await r; if (x.s !== 200) { mal++; console.log('✗ debería dejar:', t, x.s, JSON.stringify(x.d).slice(0, 200)); } };
const no = async (t, r) => { n++; const x = await r; if (x.s !== 403) { mal++; console.log('✗ debería impedir:', t, x.s, JSON.stringify(x.d).slice(0, 120)); } };
await limpia();
const jefa = await persona('jefa@x.com'), ana = await persona('ana@x.com'), pau = await persona('pau@x.com'), intruso = await persona('intruso@x.com'), sin = await persona('sin@x.com', false);
const A = 'cuentaana000001', B = 'cuentapau000001', hoy = 20817;
await commit('owner', pon('admins/jefa@x.com', {}));
const cab = (m, o = {}) => ({ nombre:'Ana', correo:m, acepta:1, perfiles:'{"list":[]}', rev:{}, disp:{ d1:{ n:'Móvil', t:1 } }, pts:{}, ...o });
const crea = (c, m, o) => [pon('cuentas/' + c, cab(m, o), { ahora:['creada', 't'], si:{ exists:false } }), pon('licencias/' + c, {}, { ahora:['ini'], si:{ exists:false } })];
const guarda = (c, m, creada, o) => ({ ...pon('cuentas/' + c, cab(m, { creada:new Date(creada), ...o }), { ahora:['t'] }) });

// Lista de invitados
const yo = (p, m, o, si = { exists:false }) => commit(p, pon('accesos/' + m, { cuenta:'cuentanueva0001', alta:1, ...o }, { si }));
const nueva = await persona('nueva@x.com');
await no('registrarse sin confirmar el correo', yo(sin, 'sin@x.com'));
await no('registrar a otra persona', yo(ana, 'pau@x.com'));
await no('registrarse sin sesión', yo(null, 'pau@x.com'));
await no('registrarse con campos de más', yo(nueva, 'nueva@x.com', { baja:false }));
await no('registrarse con una cuenta rara', yo(nueva, 'nueva@x.com', { cuenta:'a/b' }));
await si('registrarse', yo(nueva, 'nueva@x.com'));
await no('cambiarse de cuenta después', yo(nueva, 'nueva@x.com', { cuenta:'cuentanueva0002' }, { exists:true }));
await si('y crear su cuenta', commit(nueva, ...crea('cuentanueva0001', 'nueva@x.com')));
await no('registrarse en una cuenta que ya existe', yo(ana, 'ana@x.com'));
await no('registrarse y darse días', commit(nueva, pon('licencias/cuentanueva0001', { hasta:99999 })));
await si('invitar, quien administra', commit(jefa, pon('accesos/ana@x.com', { cuenta:A }), pon('accesos/pau@x.com', { cuenta:B }), pon('accesos/sin@x.com', { cuenta:'cuentasin000001' })));
await no('invitar con mayúsculas', commit(jefa, pon('accesos/Ana@x.com', { cuenta:A })));
await si('ver la propia invitación', get(ana, 'accesos/ana@x.com'));
await no('ver la de otra persona', get(ana, 'accesos/pau@x.com'));
await no('ver toda la lista', get(ana, 'accesos'));
await si('ver toda la lista, quien administra', get(jefa, 'accesos'));
await no('cambiar a qué cuenta entra uno', commit(ana, pon('accesos/ana@x.com', { cuenta:B })));
await no('sin sesión', get(null, 'accesos/ana@x.com'));
await no('hacerse administrador', commit(ana, pon('admins/ana@x.com', {})));
await no('nombrar administradores desde la app', commit(jefa, pon('admins/ana@x.com', {})));
await no('saber quién administra', get(ana, 'admins/jefa@x.com'));

// Crear la cuenta
await no('sin confirmar el correo', commit(sin, ...crea('cuentasin000001', 'sin@x.com')));
await no('sin registrar', commit(intruso, ...crea('cuentaintruso01', 'intruso@x.com')));
await no('crear en la cuenta de otro', commit(pau, ...crea(A, 'pau@x.com')));
await no('empezar con días de licencia', commit(ana, crea(A, 'ana@x.com')[0], pon('licencias/' + A, { hasta:99999 }, { ahora:['ini'] })));
await no('empezar la prueba en el futuro', commit(ana, crea(A, 'ana@x.com')[0], pon('licencias/' + A, { ini:new Date('2030-01-01') })));
await si('crear la cuenta', commit(ana, ...crea(A, 'ana@x.com')));
await si('crear la segunda', commit(pau, ...crea(B, 'pau@x.com')));
await no('repetir la prueba', commit(ana, pon('licencias/' + A, {}, { ahora:['ini'] })));
const c0 = (await get(ana, 'cuentas/' + A)).d.fields.creada.timestampValue;

// Usarla
await si('guardar el progreso', commit(ana, guarda(A, 'ana@x.com', c0), pon(`cuentas/${A}/perfiles/p1`, { j:'{}' }, { ahora:['t'] })));
await si('leerlo', get(ana, `cuentas/${A}/perfiles/p1`));
await no('leer el de otra cuenta', get(pau, `cuentas/${A}/perfiles/p1`));
await no('leer otra cuenta', get(pau, 'cuentas/' + A));
await no('escribir en otra cuenta', commit(pau, pon(`cuentas/${A}/perfiles/p1`, { j:'x' }, { ahora:['t'] })));
await no('borrar otra cuenta', commit(pau, quita('cuentas/' + A)));
await no('ver el progreso, quien administra', get(jefa, `cuentas/${A}/perfiles/p1`));
await si('ver la cabecera, quien administra', get(jefa, 'cuentas/' + A));
await si('ver todas las cuentas, quien administra', get(jefa, 'cuentas'));
await no('ver todas las cuentas', get(ana, 'cuentas'));
await no('cambiar la fecha de alta', commit(ana, guarda(A, 'ana@x.com', '2020-01-01T00:00:00Z')));
await no('poner el correo de otro', commit(ana, guarda(A, 'pau@x.com', c0)));
const disp = k => Object.fromEntries(Array.from({ length:k }, (_, i) => ['d' + i, { n:'M', t:1 }]));
await si('cinco dispositivos', commit(ana, guarda(A, 'ana@x.com', c0, { disp:disp(5) })));
await no('seis dispositivos', commit(ana, guarda(A, 'ana@x.com', c0, { disp:disp(6) })));
await no('campos de más', commit(ana, guarda(A, 'ana@x.com', c0, { otro:1 })));

// Licencia
await si('ver la propia', get(ana, 'licencias/' + A));
await no('ver la de otro', get(pau, 'licencias/' + A));
await no('darse días', commit(ana, pon('licencias/' + A, { ini:new Date(c0), hasta:hoy + 900 })));
await no('borrarla para repetir la prueba', commit(ana, quita('licencias/' + A)));
await si('dar días, quien administra', commit(jefa, pon('licencias/' + A, { ini:new Date(c0), hasta:hoy + 30 })));

// Peticiones
const pet = (m, o) => pon('peticiones/' + m, { tipo:'licencia', nombre:'Ana', ...o }, { ahora:['t'] });
await si('pedir licencia', commit(ana, pet('ana@x.com')));
await si('pedir entrar sin invitación', commit(intruso, pet('intruso@x.com', { tipo:'entrar' })));
await si('pedir el cambio de correo', commit(intruso, pet('intruso@x.com', { tipo:'cambio', viejo:'pau@x.com' })));
await no('pedir en nombre de otro', commit(intruso, pet('pau@x.com')));
await no('pedir sin confirmar el correo', commit(sin, pet('sin@x.com')));
await no('petición de otro tipo', commit(ana, pet('ana@x.com', { tipo:'dinero' })));
await no('petición enorme', commit(ana, pet('ana@x.com', { nombre:'x'.repeat(500) })));
await no('ver las peticiones', get(ana, 'peticiones'));
await si('ver las peticiones, quien administra', get(jefa, 'peticiones'));

// Cambio de correo: el nuevo entra a la misma cuenta y el viejo deja de entrar
await si('aprobar el cambio', commit(jefa, pon('accesos/intruso@x.com', { cuenta:B }), quita('accesos/pau@x.com'), quita('peticiones/intruso@x.com')));
await si('el nuevo ve la cuenta', get(intruso, 'cuentas/' + B));
await no('el viejo ya no', get(pau, 'cuentas/' + B));

// Dar de baja sin perder nada
await si('dar de baja', commit(jefa, pon('accesos/ana@x.com', { cuenta:A, baja:true })));
await no('de baja no se lee', get(ana, 'cuentas/' + A));
await no('de baja no puede registrarse otra vez', yo(ana, 'ana@x.com', { cuenta:'cuentanueva0003' }, { exists:true }));
await no('ni borrarse para volver', commit(ana, quita('accesos/ana@x.com')));
await no('de baja no se escribe', commit(ana, pon(`cuentas/${A}/perfiles/p1`, { j:'{}' }, { ahora:['t'] })));
await si('volver a invitar', commit(jefa, pon('accesos/ana@x.com', { cuenta:A })));
await si('y sigue todo', get(ana, `cuentas/${A}/perfiles/p1`));

// Borrar la cuenta: todo o nada
await no('salir de la lista dejando la cuenta', commit(ana, quita('accesos/ana@x.com')));
await si('borrarlo todo', commit(ana, quita(`cuentas/${A}/perfiles/p1`), quita('cuentas/' + A), quita('licencias/' + A), quita('peticiones/ana@x.com'), quita('accesos/ana@x.com')));
await no('después ya no entra', commit(ana, ...crea(A, 'ana@x.com')));
await no('otra colección cualquiera', commit(jefa, pon('otra/x', {})));

// La marca para saber desde fuera que estas reglas están puestas (android/google/google.py): se puede mirar, no hay nada, y no se puede escribir
const nadie = async d => (await get(null, d)).s; n += 3;
if (await nadie('reglas/1') !== 404 || await nadie('reglas/2') !== 404 || await nadie('reglas/0') !== 403 || await nadie('accesos/ana@x.com') !== 403) { mal++; console.log('✗ la marca de las reglas'); }
await no('escribir la marca', commit(jefa, pon('reglas/1', {})));
console.log(mal ? `${mal} de ${n} mal` : `Reglas: ${n} comprobaciones bien`); process.exit(mal ? 1 : 0);
