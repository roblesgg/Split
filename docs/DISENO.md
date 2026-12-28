# split

App de finanzas personales: reparte tu sueldo por porcentajes, registra gastos e
ingresos, y mira qué está pasando de verdad con tu dinero.

Vanilla puro: HTML + CSS + JS, sin build, sin dependencias, sin npm.

## Cómo abrirla

Doble clic en `index.html`. Ya está.

Funciona desde `file://` porque no usa módulos ES ni `fetch`: los scripts son
clásicos y se cargan en orden. Comprobado en Chrome que `localStorage` también
funciona desde `file://`, así que lo que registres sobrevive a las recargas sin
montar ningún servidor.

Si algún navegador bloqueara el almacenamiento (modo privado, políticas
corporativas), la app lo detecta y sigue funcionando en memoria durante la
sesión. Si te pasa y quieres persistencia, sírvela por HTTP:

```
npx serve .          # o
python -m http.server
```

## La primera vez que se abre

Se arranca en blanco, sin datos de ejemplo, y sale la bienvenida: **una pregunta
por pantalla y casi todo a toques**. La tarjeta de tu cuenta te acompaña de una
pantalla a otra y se rellena según contestas, para que se vea para qué sirve
cada respuesta.

| Pantalla | Qué pregunta |
|---|---|
| **Hola** | Nada. Dice que lo que apuntes se queda en el móvil, y ofrece «Ya usaba Split» |
| **Dónde tienes el dinero** | El nombre de la cuenta: viene puesta «Principal», y vale cualquier otro. Y su color |
| **Cuánto hay ahora** | El saldo, con el teclado propio. Vale «Ahora no lo sé» |
| **Cuándo empieza tu mes** | El día 1 o el día que cobras; los días solo salen si hacen falta |
| **Cómo te gusta más** | Clara, oscura o automática. Se cambia al tocarla |
| **Que no se pierda nada** | Dónde va la copia: la nube, una carpeta o más tarde. Es la única que hay que contestar, porque desinstalar la app se lleva lo que haya dentro |
| **Todo tuyo** | Por dónde empezar: un gasto, lo que cobras, un límite |

Los cobros, las categorías y los límites **no se preguntan**: se ofrecen al final
y si no, se ponen sobre la marcha. Preguntarlo todo el primer día es la forma más
rápida de que alguien cierre la app y no vuelva.

- **Nada de tu dinero se guarda hasta el último botón**, y «Saltar» no toca nada.
- **Si se cierra a medias, vuelve a salir** (`guiaAMedias`, en los ajustes de este
  móvil, fuera del estado).
- **«Ya usaba Split»** enseña las copias que haya en el móvil, la nube o un archivo.
- Se puede repetir desde **Ajustes → Volver a la bienvenida**. Con movimientos
  apuntados no pregunta el saldo: ya no es «lo que hay ahora», y contestarlo
  descuadraría la cuenta.

## La 2.0 en una página

La app se rehízo por fuera entera y por dentro casi nada: los datos son los
mismos y se guardan igual. Lo que hay que saber antes de tocar una pantalla:

- **Cristal sobrio.** Dos temas, plata y grafito. Tinta sobre cristal; el color
  se guarda para lo que significa algo (verde lo que entra, cobre lo que está
  cerca del tope, rojo lo que se ha pasado o se borra).
- **Onest**, gordita y moderna, metida en la app. Cifras grandes, esquinas muy
  redondas, nada fino.
- **Todo se mueve.** Nada aparece de golpe: se entra en cascada, la tarjeta que
  tocas crece hasta ser la pantalla, las cifras cambian en su sitio, lo que se
  borra se pliega. Con «reducir movimiento» en el móvil, todo está quieto.
- **Nada de controles de Android.** Ni calendario, ni reloj, ni desplegables, ni
  teclado numérico del sistema: son todos propios (`js/app/hojas.js`). El
  teclado del móvil solo sale para escribir texto.
- **Se adapta**, de 320 px a un monitor. Ver más abajo.
- **Todo se puede deshacer.** Borrar, confirmar o saltar algo saca un aviso con
  «Deshacer», y solo pregunta antes lo que se lleva muchas cosas por delante.

## Un código para todos los anchos

| Ancho | Qué cambia |
|---|---|
| **< 350 px** | La barra de abajo se queda en iconos y los campos dobles se aprietan |
| **350 a 699 px** | Una columna, barra de abajo y el + siempre a mano |
| **700 px y más** | La barra se va a la izquierda y las listas a dos columnas |
| **1100 px y más** | Tres columnas en Inicio y en Análisis |

En pantallas bajas el teclado y las cifras encogen, y si ni así cabe, la
pantalla se desplaza. Si en el móvil tienes la letra grande, las cifras gordas
se encogen lo justo para no salirse (`--zoom`, que se mide al arrancar).

## Cuándo empieza tu mes

De fábrica el mes de la app es el del calendario: del 1 al último día. Pero si
cobras el 25 y tu mes de verdad va del 25 al 24, se cambia el día en que se
reinicia todo: la bienvenida lo pregunta, y después está
siempre en **Ajustes → Cuándo empieza tu mes**.

Ese día manda sobre **todo lo que la app cuenta**: los totales del Resumen, el
los límites, el histórico de Análisis, la navegación de Movimientos y el mapa de
calor. No hay dos calendarios conviviendo — si tu mes empieza el 25, la app
entera empieza el 25, y la cabecera dice «25 ago – 24 sep» en vez de «agosto»,
porque llamarle agosto sería mentir.

- El día máximo es el **28**, por lo mismo que en los programados: un mes que
  empezara el 31 no existiría en febrero.
- **Lo que se cobra sigue el calendario, no el ciclo.** Un recibo domiciliado el
  día 3 se cobra el 3, tengas el corte donde lo tengas. El ciclo manda en lo que
  se mira; el calendario, en lo que se paga.
- Con el día 1 —lo que trae la app— todo funciona exactamente como funcionaba
  antes de que existieran los ciclos.

Por dentro, un ciclo se identifica por el mes en el que **empieza**, así que
sigue siendo una clave `AAAA-MM` y todo lo que ya guardaba meses no se entera.

## Un sueldo que se cobra por adelantado

Quien cobra el día 25 no cobra por el mes que se acaba: cobra para el que
entra. Si eso no se pudiera decir, el día 1 el mes nuevo arrancaría marcando
**cero ingresos** —y con ellos la tasa de ahorro, la media de lo que entra y lo
que se puede repartir en límites— hasta que llegara el cobro siguiente.

Por eso un ingreso programado tiene **«Cuenta para el mes siguiente»**. Con eso
puesto, lo que se apunte cuenta para el mes que **arranca a partir de la
fecha**, no para aquel en cuyo calendario cae.

Es «el que arranca a partir de aquí» y no «el de después» por una razón muy
concreta: en una casa con dos sueldos, uno entra el 25 y el otro el 1 —o el 30,
si el 1 cae en fin de semana—. Con esa regla los tres casos caen en el mismo
mes, que es el que se paga con ellos:

| Se cobra el | Cuenta para (con el mes empezando el 1) |
|---|---|
| 25 de septiembre | octubre |
| 30 de septiembre | octubre |
| 1 de octubre | octubre — ese día ya **es** octubre |

El interruptor solo sale en **ingresos mensuales**: en un gasto, o en un cobro
semanal, «el mes siguiente» no quiere decir nada. Y la pista de debajo no
explica la regla, dice el resultado con los meses de verdad —«lo que cobres el
25 contará para octubre»—, que se entiende a la primera y se actualiza según
escribes el día.

### La pregunta, al apuntar el ingreso

Marcar el programado sirve para el sueldo de todos los meses, pero la pregunta
hay que poder contestarla también **el día que apuntas el dinero**. Así que al
apuntar un ingreso —y al confirmar uno programado, que es la pantalla donde
llega el sueldo del 25— sale **«Para qué mes es»** con dos botones: el mes de
su fecha y el siguiente.

Va **a la vista y no dentro de «Más detalles»**, porque escondida no la
encuentra quien la necesita. Y va **ya contestada**, con el mes de la fecha
marcado: quien no tenga nada que decir la lee de un vistazo y sigue. Parar la
hoja a esperar una respuesta sería cobrar un peaje en cada ingreso, y la
inmensa mayoría no lo necesitan.

Debajo, una línea que cambia según el caso:

| Cuándo | Qué dice |
|---|---|
| Un ingreso normal, a mitad de mes | «Sumará en septiembre, como su fecha» |
| En los **últimos 7 días** del ciclo | «Lo cobras casi al final del mes: si es el sueldo con el que vas a vivir octubre, elígelo» |
| Con el siguiente elegido | «Sumará en octubre, no en el mes en que lo cobras» |

Solo sale en **ingresos**: en un gasto no se plantea, y un traspaso no entra en
ningún total, así que su mes no cambiaría nada. En la hoja de confirmar, viene
contestada con lo que dijera el programado, así que quien ya lo tenga marcado
no vuelve a decidir nada.

El **mes anterior** aparece como tercer botón solo si el movimiento ya lo tiene
puesto. Es para no encerrar a quien lo eligió desde «Más detalles»: si no se
ofreciera, no habría forma de verlo ni de quitarlo desde ahí.

### A un gasto también, pero solo cuando lo es

En cuanto has cobrado el sueldo del mes que entra, **lo que gastas los días 26,
27 y 28 sale de ese sueldo**, no del mes que se acaba: tiene que descontar de
los límites del mes siguiente, no de los del que se va.

Así que el gasto lleva la misma pregunta —y la misma línea, dicha en sus
términos: «descontará de los límites de octubre»—. Pero **no siempre**. Un café
un día 8 no se plantea de qué mes es, y ponerle la pregunta delante trescientas
veces al año para las cuatro en que importa es la forma segura de que deje de
leerse. Sale cuando:

- el gasto **ya cuenta para otro mes** —para poder verlo y deshacerlo—,
- **ya has cruzado**: lo último apuntado contaba para el mes que viene,
- o quedan **7 días o menos** de ciclo, que es cuando se cobra el sueldo del mes
  que entra y se empieza a gastar de él.

Un gasto de mitad de mes no lleva la pregunta, pero sigue teniendo **«Cuenta
para»** dentro de **Más detalles**, con tres meses: el anterior, el suyo y el
siguiente. Es para el recibo de diciembre que se carga en enero.

Cuando la pregunta está arriba, ese campo desaparece de «Más detalles»: el mismo
dato en dos sitios de la misma hoja es la forma segura de que un día discrepen.

### Una vez has cruzado, no hay que repetirlo

Decir mes a mes «esto también es de octubre» sería peor que no poder decirlo.
Así que **manda lo último que dijiste**: un movimiento nuevo se propone en el
mes del movimiento más reciente de su mismo mes que no sea posterior a su fecha.
Cobras el sueldo el 25 y lo pones en octubre; a partir de ahí todo lo que
apuntes nace en octubre, sin volver a tocar nada.

No se guarda ningún ajuste ni ninguna fecha de corte: **lo que ya está apuntado
lo cuenta solo**, así que no hay forma de que un ajuste y los movimientos digan
cosas distintas. Y como es una propuesta y no una imposición, la pregunta sigue
delante y se cambia de un toque.

El contagio va **solo hacia delante**:

- Un movimiento que cuenta para el mes **anterior** —el recibo de diciembre que
  te cargan en enero— es cosa suya y no arrastra a los que vengan detrás.
- **Devolver uno a su mes corta la cadena.** Es la forma de decir «ya está,
  vuelvo a lo normal», y también de deshacer una marca puesta por error sin que
  siga contagiando.
- Un movimiento **anterior** a la fecha en que cruzaste no se ve afectado: el
  gasto del día 24 sigue siendo de septiembre aunque el sueldo del 25 esté en
  octubre.

### El mes que se mira es el mes en el que estás

De poco sirve apuntar el gasto del día 26 en octubre si el panel sigue enseñando
septiembre: la barra del límite no se movería al gastar, y el movimiento recién
apuntado no saldría en la lista a la que llegas. Estarías **mirando un mes y
escribiendo en otro**.

Así que el mes que se enseña sale de la misma función que decide dónde va lo que
apuntas. No es «hoy es 26, luego septiembre», es «lo último que dije fue octubre,
luego octubre». En cuanto cruzas:

- el **Resumen** pasa a decir «Límites de octubre», y con él el rosco, el mapa de
  calor y el objetivo de la cuenta;
- **Movimientos** arranca en octubre, así que lo que acabas de apuntar está ahí;
- la pantalla de una **cuenta** y el **widget** enseñan lo mismo que la app.

Todo va etiquetado con el nombre del mes, así que el cambio se ve; y las flechas
de Movimientos siguen llevando a septiembre, que no se ha borrado.

`cicloActual()` sigue siendo **el del calendario** y no se toca: lo usan las
cuentas de días y quien de verdad necesita saber en qué mes estamos. Lo que se
mira es `cicloEnCurso()`.

Un detalle honesto: del mes que **todavía no ha empezado** no hay días corridos,
así que el límite dice «te quedan 31 días» y la marca de «hoy» está a cero. Es la
verdad — has empezado a gastar octubre antes de que octubre empiece.

### Por dentro

El movimiento guarda **`ciclo`**, y solo cuando de verdad cambia algo: si
coincide con el de su fecha no se escribe, porque sería un campo repitiendo lo
que ya dice `date`. Todo lo que agrupa por mes pasa por `cicloDeMov(t)`, que
devuelve `t.ciclo || ciclo(t.date)` — una sola función, para que los totales, la
media de ingresos, la tasa de ahorro y los límites no puedan discrepar sobre el
mismo dinero.

El mes se calcula **al apuntar** y viaja escrito en el movimiento. No se deduce
después a propósito: así un sueldo ya cobrado se queda donde estaba aunque luego
se quite la marca del programado o se cambie el día en que empieza el mes. Lo
que ya pasó no se recoloca solo.

La única pantalla donde un movimiento así no aparece es el **mapa de calor** de
gasto diario: su día no existe en ese ciclo, y pintarlo en el primero o en el
último sería inventarse una fecha. Suma en los totales del mes igual.

Y si prefieres no marcar nada: poner **el corte del mes en el 25** resuelve el
mismo caso por otro lado, porque entonces el del 25, el del 30 y el del 1 caen
todos dentro del ciclo `25 sep – 24 oct`. A cambio, los gastos del 25 al 30
pasan a contar en ese mismo mes y la cabecera deja de decir «octubre».

## Cuánto cuentas al mes

En **Ajustes** decides sobre cuánto dinero se habla:

- **Automático** — la media de lo que ha entrado de verdad en tus últimos 3, 6 o
  12 meses cerrados. No hay que declarar nada: si un mes cobras más, la media
  sube sola. Los meses sin ningún ingreso no cuentan, para que no hundan la
  media cuando aún no usabas la app.
- **Trabajos** — la suma de tus ingresos programados, ya repartidos al mes.
- **Manual** — una cifra fija que pones tú.

No hay que configurar sueldos ni número de pagas: no todo lo que entra es una
nómina, y no todos los meses entra lo mismo.

Esa cifra ya no reparte nada: solo sirve para decirte qué porcentaje de lo que
entra supone cada límite. Los topes se ponen en euros.

## Límites del mes

Un límite es un **tope con nombre**: cuánto quieres gastar y en qué. Puedes
tener los que hagan falta y cada uno va a lo suyo. Viven en
**Ajustes → Límites de [el mes]**.

| | |
|---|---|
| **Nombre** | «Gasolina», «Gastos», «Caprichos» — el tuyo |
| **Cuánto** | El tope, en euros |
| **A qué afecta** | A todos los gastos · solo a estas categorías · a todos menos estas |

El caso que lo explica, tal cual: **«Gasolina»**, 200 €, *solo* la categoría
gasolina. Y aparte **«Gastos»**, 1.200 €, *todo menos* suscripciones y gasolina
— porque un préstamo o una suscripción no son decisiones del mes.

### Cada límite manda sobre lo suyo

Un repostaje sube la barra de todos los límites que incluyan gasolina, y de
ninguno más. Si no quieres que cuente dos veces, la excluyes del general: es
explícito, se ve en su ficha y no hay que adivinar ninguna regla de prioridad.

**Excluir una categoría madre excluye también a sus subcategorías.** Si dejas
fuera «Suscripciones», ninguna de las de dentro se te cuela por detrás. Y al
revés: marcar la madre las trae a todas. Una hija suelta sí se puede marcar
sola, sin arrastrar a la madre.

### Los euros que escribes son los que quedan

El tope se guarda **en euros**, que es como se piensa: «doscientos al mes de
gasolina». El porcentaje sobre lo que entra sigue enseñándose, pero ya solo es
una lectura.

Antes era al revés —se guardaba el porcentaje, redondeado al entero— y eso tenía
un fallo feo: 200 € sobre 2.178 se guardaban como 9 %, y de ese 9 % salían luego
196 €. Bastaba con repintar la lista para que las cifras que habías escrito se
movieran solas.

### Qué cuenta y qué no

Solo cuenta lo que **sales gastando de verdad este ciclo**. No cuentan:

- Los **traspasos**: pasar dinero a tu propia hucha no es gastar.
- Lo que sale de un **apartado**: ese dinero ya lo habías separado (más abajo).

Lo que no entre en ningún límite se sigue contando en todas partes, simplemente
no tiene tope — y la sección lo dice: «12,00 € de este mes no entran en ningún
límite».

### El periodo y las cuentas

Un límite vuelve a cero **cada N días, semanas, meses o años**, de un día a un
año. Por meses sigue tu ciclo —si tu mes empieza el 25, el límite también—; por
días y semanas cuenta desde el día en que lo pusiste. Lo que sobra no se guarda
para el siguiente.

Y puede mirar **solo algunas cuentas**: las que elijas, o todas.

Por dentro son cuatro campos que un límite de antes no tiene (`unidad`, `cada`,
`ancla` y `accountIds`); sin ellos se comporta como siempre, cada mes y en todas
las cuentas. No cambia el esquema: una versión anterior los ignora y los
conserva.

### Cómo se ve

- En **Límites**, un aro por límite con lo que queda en grande.
- En **Inicio**, el que va más apurado.
- Al apuntar, un aviso al llegar al **85 %** y otro al pasarte. Los dos se apagan
  en Ajustes, Avisos.

El color nunca va solo: siempre lo acompaña la palabra.

**No es un tope duro: la app avisa, no bloquea.** Si te impidiera apuntar el
gasto, lo apuntarías en otro sitio y entonces la app te estaría mintiendo.

**Corregir un saldo no cuenta como gasto**, ni aquí ni en las estadísticas:
arreglar la cuenta no es gastar.

## La pantalla de una cuenta es un panel, y cada cuenta tiene el suyo

Arriba, el carrusel: **una tarjetita por cuenta**, y al final la de añadir otra.
**La tarjeta centrada manda sobre todo lo que hay debajo:** las cifras, los
gráficos, los movimientos. Deslizas y el panel entero cambia de cuenta.

Son tarjetitas y no tarjetones porque así se ve la de al lado y se sabe cuántas
cuentas hay sin deslizar a ciegas — y porque lo que se viene a mirar es el panel
de debajo. La que manda va entera y con un sello de **«Viendo»**; las demás, un
punto más pequeñas y apagadas. La diferencia no la lleva el color: el color es
el de cada cuenta y cambia en todas.

**La cuenta que dejes puesta se guarda.** Cerrar la app y volver a abrirla te
deja donde estabas, no en la primera de la lista: uno opera casi siempre con la
misma cuenta y tenerla que buscar cada mañana es trabajo que la app puede
ahorrarse. Si esa cuenta se borra, el Resumen se cae a la primera que quede en
vez de quedarse en blanco.

No hay tarjeta de «todo tu dinero». La hubo, y era la primera, así que la app
abría siempre ahí y había que deslizar hasta la de verdad. El saldo de todas
juntas sigue estando: en **Mi dinero**, sobre la lista de cuentas, y en
**Análisis**, arriba del todo. Es un dato que se consulta, no uno que estorbe
cada vez que abres la app.

Tocar hace dos cosas, en este orden: la tarjeta que no está centrada se centra,
y la que ya lo está se abre. Deslizar elige, tocar la que miras entra.

### La cuenta ya viene ordenada

Debajo de los cuatro botones hay **tres pestañas**, una por pregunta:

| Pestaña | Contesta a | Qué enseña |
|---|---|---|
| **Movimientos** | ¿Qué ha pasado? | Los dos próximos programados y los últimos doce apuntes |
| **Límites** | ¿Cuánto me queda? | Los límites que miran esta cuenta, sus apartados y **«Añadir»**. El tope ya está en la tarjeta: no se repite |
| **Resumen** | ¿Cómo voy? | Entra, sale y ahorras; en qué se va y mes a mes |

No hay nada que poner, quitar ni colocar. Hubo un panel de quince módulos que
cada cuenta montaba a su manera, y era trabajo para quien la usa: varios decían
casi lo mismo («Límites», «El límite más apurado», un módulo por límite; «En qué
se te va» y «Gasto por categoría») y había que entenderlos todos para elegir. Si
algo falta en la cuenta, se arregla para todas, no se da a elegir.

- **Lo demás está en Análisis**: el día a día, los sitios donde más gastas y el
  anillo por categoría.
- **«Añadir»** es uno solo y pregunta qué: un límite (nace mirando esta cuenta),
  un apartado o el tope, si no lo tiene.
- Siempre se entra por **Movimientos**. En un ordenador no hay pestañas: caben
  las tres a la vez.

### La tendencia compara el mismo tramo, no el mes entero

El porcentaje de debajo de **Ingresos, Gastos y Ahorro** compara lo que llevas
con el mes anterior **hasta el mismo día**. Compararlo con el mes entero decía,
el día 18, «gastas un 24 % menos» en verde y «ingresas un 81 % menos» en rojo,
cuando solo faltaban trece días de mes y el sueldo no había entrado: noticias
falsas en las dos direcciones.

Si no hay con qué comparar con justicia —otro periodo que no sea el mes, o un
mes que todavía no ha empezado— sale un guion, no un número. Se calcula sobre
el mes que se **mira** (`cicloEnCurso`), no sobre el del calendario. Es
`totalesResumenAnterior`, y no guarda nada.

En **Análisis**, el último tramo del histórico va a trazos y su tooltip dice
«sin acabar»: un mes a medias dibujado igual que uno cerrado parece un
desplome.

**Un bloque sin nada que enseñar no ocupa hueco.** Un panel con seis huecos
vacíos da la impresión de que la app está rota.

### Por dentro

- `js/screens/cuenta.js` dice **qué piezas salen en cada pestaña y en qué orden**.
- `js/screens/bloques.js` **pinta cada pieza**. Todas reciben el mismo contexto
  —la cuenta, el ciclo— y ninguna sabe de las demás. La que no tiene nada que
  enseñar devuelve vacío y no ocupa sitio.
- `js/data/paneles.js` guarda la última cuenta que se ha mirado. También conserva
  los paneles que cada uno se montó cuando se podía: ya no se usan, pero no se
  borran.

## Qué hay en cada pantalla

| Pantalla | Qué hace |
|---|---|
| **Inicio** | Todo tu dinero, tus cuentas, el límite más apurado, lo próximo que toca y los últimos movimientos |
| **Programados** | Lo que se repite, por orden de cuándo toca, con «Ya lo he pagado» en cada uno |
| **Límites** | Un aro por límite |
| **Análisis** | Historial, ahorro por mes, en qué se va, dónde más gastas, día a día y lecturas automáticas |
| **Una cuenta** | Su tarjeta, los cuatro botones y tres pestañas: movimientos, límites y resumen |
| **Movimientos** | Por días y por meses, con búsqueda y filtros. Tocar uno lo abre para cambiarlo |
| **Ajustes** | Cuentas, categorías, tu mes, metas, avisos, tema, bloqueo y copias |

El **ojo** tapa todos los importes de la app y se queda como lo dejes. Todo lo
que enseña dinero pasa por `A.dinero` y compañía, nunca por `S.money` a pelo: es
la única forma de que no se escape ninguno.

**Archivar** una cuenta la quita de en medio sin borrar nada. Y una cuenta puede
quedarse **fuera del total** si no quieres que sume en «Todo tu dinero».

## Objetivo de gasto por cuenta

Otro eje distinto de los límites del mes, y por eso se llama distinto también
en el código: **los límites miran en qué se va el dinero, el objetivo mira de
qué cuenta sale.** Cada cuenta puede llevar el suyo, y se vacía solo cuando
empieza el ciclo siguiente. Se pone al crearla o editarla, y dejar el campo
vacío es no tener ninguno.

La cifra que manda es **el porcentaje que te queda**, no lo gastado: es lo que
de verdad se quiere saber al mirar. Los euros van debajo, en pequeño, para
quien quiera el detalle.

- En el **Resumen**, la tarjeta de la cuenta lleva la barra llenándose y
  «te queda el 72 % de 2000 €».
- **Dentro de la cuenta**, el porcentaje va grande, con la barra y el detalle
  en euros y los días que quedan de ciclo.
- En **Planes**, la lista de cuentas dice cuáles tienen objetivo.

Los escalones son los mismos que los de los límites por tipo de gasto, para que
«al límite» signifique lo mismo en toda la app: a partir del **85 %** avisa, y
pasado el 100 % lo dice en rojo. El color nunca va solo: cada escalón lleva su
icono y su frase.

**No es un tope duro: la app avisa, no bloquea.** Si te impidiera apuntar el
gasto, lo apuntarías en otro sitio y entonces la app te estaría mintiendo.

Solo cuenta lo que **sale de esa cuenta como gasto**. Un traspaso a tu propia
hucha no es gastar, así que no suma, igual que no suma en ningún otro total.
Tampoco suma lo que sale de un apartado (ver más abajo).

## Apartados

Un **apartado** es una sub-bolsa dentro de una cuenta. Separas 200 € para
gasolina y esos 200 dejan de contar en el resto de tus gastos, porque ya los
tienes guardados.

**Apartar no mueve el dinero de sitio: lo reserva.** El saldo de la cuenta sigue
siendo el mismo, y por eso lo que ves en la app sigue cuadrando con lo que ves
en el banco. Dentro de la cuenta se enseñan las dos cifras: el saldo y cuánto
de ese saldo está disponible de verdad.

Se crean desde **la cuenta a la que pertenecen**, con su nombre, su emoji y su
color. Cada uno lleva:

- **Cuánto apartas cada ciclo.** Se mete solo al empezar cada uno. Si lo dejas
  vacío, vas metiendo tú a mano cuando quieras.
- **Las categorías que se descuentan solas.** Si «Gasolina» está atada al
  apartado, un gasto de gasolina pagado con esa cuenta sale de ahí sin que
  tengas que decir nada. Al apuntarlo la app te lo dice, y se puede quitar de un
  toque.

### La regla que lo hace útil

Un gasto que sale de un apartado **no cuenta en el objetivo de gasto de la
cuenta ni en los límites por tipo de gasto**. Ese dinero ya lo habías separado:
si contara otra vez, lo estarías gastando dos veces.

Lo que sí hace es contar donde tiene que contar. Sale en Movimientos, en los
totales del ciclo y en el gráfico de en qué se te va, porque ese gasto existió.
Lo único que cambia es que no consume tu límite general, porque consumió
el suyo.

### El sobrante se acumula

Si apartas 200 € y gastas 160, el ciclo siguiente empiezas con 240. Es lo que
haría un sobre de verdad. Para bajarlo, se devuelve a la cuenta a mano con el
botón de la fila.

**Pasarte no está bloqueado.** Si te pasas, el apartado se queda en negativo y
la app lo dice en rojo, pero te deja apuntarlo. Bloquearlo haría que el gasto se
apuntara en otro sitio, y entonces la app te estaría mintiendo.

### Cómo se guarda

El saldo **no se guarda: se calcula**. Lo que se guarda son los aportes —cuánto
has metido y en qué ciclo— y el saldo sale de restarles lo gastado. Un número
guardado que hubiera que ir subiendo y bajando a mano se desincronizaría en
cuanto editas o borras un movimiento, y en una app de dinero eso no se puede
permitir.

Borrar un apartado **no borra sus gastos**: los suelta. Vuelven a contar en el
objetivo de la cuenta, que es donde habrían estado siempre.

## Cara, nombre y color: la vista previa es el editor

Las tres cosas de la app que tienen emoji, nombre y color —categorías,
apartados y límites— comparten una sola fila:

```
[ ⛽ ]  Gasolina                              ●
  ↑        ↑                                  ↑
 emojis   se escribe aquí                  colores
```

Tocas la cara y salen **todos** los emojis; tocas el punto y salen todos los
colores; y el nombre se escribe donde se lee. Solo se abre un cajón a la vez,
así que la hoja no crece por los dos lados.

Antes eran cuatro campos apilados: una vista previa que no se podía tocar y
debajo «Nombre», «Emoji» y «Color», cada uno con su etiqueta y su rejilla
siempre abierta. Media hoja para decidir tres cosas, y había que bajar hasta el
final para encontrar el botón de guardar. Ahora el formulario entero cabe de una
vez en la pantalla.

## Categorías

Se crean, se renombran, se les cambia el **emoji** y el **color**, y se borran.
No hay límite: la app trae unas básicas y a partir de ahí cada uno monta las
suyas.

De fábrica vienen diez de gasto (Comida, Compras, Gasolina, Transporte, Hogar,
Ocio, Salud, Suscripciones, Regalos y Otros) y cuatro de ingreso (Ingreso,
Sueldo, Extra y Regalo).

Se gestionan desde **Ajustes → Categorías**, o con el botón **+** que hay al
final del selector cuando estás apuntando un movimiento: crea la categoría sin
perder el importe que llevaras tecleado y vuelve con ella ya elegida.

Una categoría **no se puede borrar si tiene movimientos**, igual que las
cuentas: la app dice cuántos hay en lugar de dejar importes sin clasificar. Las
nuevas de gasto entran en el reparto al 0 %, así que crear una no te mueve
ningún límite.

### Los 16 colores

Están en `tokens.css` como `--cat-1..16`, en **8 familias de tono × 2
luminosidades**. Los pares de una misma familia (azul / azul hondo, rojo /
granate) se distinguen por claro-oscuro, que el daltonismo no altera; las
familias entre sí, por tono.

Con 16 colores no existe separación perfecta bajo daltonismo: el suelo es ΔE 4,2
en claro y 2,2 en oscuro, y ese último es entre azul y violeta, que ya venía así
de `--series-1` / `--series-7`. No importa aquí porque **el color de una
categoría nunca viaja solo**: siempre lleva su emoji y su nombre al lado.

## Subcategorías, sin salir de apuntar

Tocar una categoría al apuntar un gasto la elige **y abre lo que hay dentro**,
tenga subcategorías o no. Ese «o no» es la parte que importa: si el cajón solo se
abriera cuando ya las tiene, no habría forma de crear la primera — que es justo
cuando hace falta.

Así que se puede estar apuntando un almuerzo, tocar **Comida**, darle a
**«+ Crear subcategoría»**, crear *Almuerzos trabajo* ahí mismo y seguir con el
importe que ya llevabas tecleado. Al volver, la nueva viene elegida.

Quedarse en la madre sigue siendo una respuesta válida: elegir «Comida» a secas
vale, y afinar es un toque más. Volver a tocarla cierra el cajón y te deja en
ella.

El cajón se abre **en la fila de la categoría que tocas**, no al final de la
rejilla: con doce categorías, abajo quedaba fuera de la pantalla y tocar parecía
no hacer nada. Es un bloque a todo el ancho metido justo detrás de la última
casilla de esa fila, así que solo empuja lo que hay de ahí para abajo, y una
flechita apunta a la columna que tocaste — que es lo que ata una cosa con la
otra sin tener que explicarlo. Los chips entran uno detrás de otro para que se
vea de dónde salen.

Y la madre se queda marcada cuando lo elegido es una hija suya: sin eso, al
afinar la rejilla se quedaba entera sin marcar y parecía que no habías elegido
nada.

### Una subcategoría lleva la cara de su madre

El icono y el color no se eligen: son los de la madre. Las de dentro son la
misma cosa contada más fina, y con cara propia parecían tres categorías sueltas
en vez de tres maneras de gastar en comida — en el cajón, en la lista de
movimientos y en cualquier gráfico.

Así que el formulario **no enseña la rejilla de emojis** cuando hay madre:
enseña la cara que va a llevar y dice de quién es. Antes el color ya se heredaba
pero la rejilla seguía ahí, así que elegías uno y al guardar se perdía sin decir
nada, que es la peor forma de decidir por alguien.

La regla vive en el store y no en la pantalla, así que vale también para lo que
llegue por otro camino: **cambiarle el icono a una madre se lo cambia a todas
las de dentro**, y meter una categoría suelta dentro de otra la adopta. Sacarla
la deja con la que tenga puesta y ya puede elegir la suya.

Como en una lista plana varias comparten icono, en **Ajustes → Categorías** cada
una dice de quién es: «En Comida · 3 movimientos».

### Las de dentro, dentro

Editando una categoría se ven **sus subcategorías** y se crea una ahí mismo, con
lo que ha usado cada una. Y ese es el **único** sitio donde se editan: en
**Ajustes → Categorías** solo salen las madres, cada una diciendo cuántas lleva
dentro. Sueltas en esa lista aparentaban ser una categoría más y dejaban dos
sitios donde tocar lo mismo.

Al apuntar un gasto pasa igual: la rejilla enseña **solo las madres**, y tocar
una abre las suyas debajo para afinar. Elegir «Comida» a secas sigue valiendo.

Saltar de la madre a una de dentro **guarda antes lo que llevaras escrito**: si
no, cambiarle el nombre y tocar «Nueva subcategoría» se comería el cambio sin
decir nada.

En los gráficos, una subcategoría **suma dentro de su madre** —un gasto de
«Almuerzos trabajo» aparece como Comida—, pero en la lista de movimientos se
distingue.

## Teclear un importe

Los dígitos van al **entero**, y los decimales solo salen si tocas la **coma**.
12 € son dos teclas: `1` `2`. Y 12,50 € son `1` `2` `,` `5` `0`, que es
exactamente el orden en que se dice.

Antes se guardaba en céntimos y cada tecla entraba por la derecha: para poner
12 € había que teclear `1` `2` `0` `0` y por el camino se leía «0,01», «0,12»,
«1,20». Cuatro pulsaciones y tres cifras que no eran la que querías, cuando la
inmensa mayoría de los gastos son redondos o casi.

Donde estaba el `00` está ahora la coma, que es la tecla que sí hace falta. Se
admiten dos decimales y una sola coma; empezar por ella es «cero coma»; y en un
teclado de ordenador el punto del bloque numérico también escribe la coma.

Lo que se guarda mientras escribes es **lo tecleado** —`"12"`, `"12,"`,
`"12,5"`— y no un número: hace falta distinguir «12» de «12,» para saber si la
coma ya está puesta, y eso un número no lo puede contar. La regla vive en
`js/app/importe.js` y la comparten los dos teclados de la app, el de apuntar y
el de confirmar un cobro.

## Qué se guarda de cada movimiento


Importe, categoría, cuenta, **fecha y hora**, un **título** corto para la lista,
**notas** largas para lo que no cabe en el título, **etiquetas** y **adjuntos**.

Las **etiquetas** son transversales a la categoría: «Vacaciones» puede caer en
Comida y en Transporte a la vez. Se crean al vuelo desde el propio movimiento.

Los **adjuntos** (fotos de tickets) **no van en `localStorage`**. El estado
entero se guarda ahí como una cadena JSON y la cuota ronda los 5 MB: una sola
foto en base64 se la comería y a partir de ahí dejaría de guardarse todo lo
demás. Van en **IndexedDB**, y el movimiento solo se queda con el id. Antes de
guardarla, la imagen se reduce con un canvas a 1400 px de lado mayor y JPEG al
72 %, que deja un ticket de cámara en unos 150 KB.

### Lo que sustituye todo, nunca a ciegas

Importar un archivo, cargar los datos de ejemplo y vaciar sustituyen el estado
entero, y los datos viven solo en el móvil. Por eso las tres hacen lo mismo:

- **Antes de tocar nada apartan lo que hay**, en su propia clave
  (`split.state.v1.antes`), fuera del estado: no entra en Exportar, no pasa por
  la migración y no cambia la forma de los datos. Si no cabe la copia, no hacen
  nada.
- **Importar enseña primero qué trae el archivo y qué tienes** —«trae 12
  movimientos, ahora tienes 346»— y pide confirmar. Un archivo que no es de
  split, está roto o es de una versión más nueva que la app se rechaza con un
  mensaje legible, sin tocar nada.
- **Se puede volver.** Un «Deshacer» en el aviso y, después, la fila **Volver a
  lo de antes** en Ajustes. Volver intercambia: lo de ahora pasa a ser la copia,
  así que se puede ir y volver sin perder ninguna de las dos.
- Vaciar dos veces seguidas no pisa la copia buena con un estado vacío.

Y si al arrancar lo guardado **no se puede leer**, no se empieza en blanco
encima: se aparta en `split.state.v1.rescate` y Ajustes ofrece descargarlo.
Antes el primer guardado lo machacaba para siempre.

### Guardar copia: sacar los datos del móvil de verdad

Los datos viven solo en el móvil, así que perder el móvil sin copia es perderlo
todo. Hasta la 1.44, **Exportar** creaba el archivo con un enlace de descarga
del navegador, y dentro del WebView de Capacitor eso **no guarda nada**: se
comprobó en un móvil real, con adb, buscando el archivo por nombre en todo el
almacenamiento después de pulsar el botón. Y la app decía «Archivo descargado»
igualmente.

Ahora la fila se llama **Guardar copia** y, en el móvil, abre el **menú de
compartir de Android** (Drive, correo, WhatsApp, Archivos…). Lo hace un plugin
nativo, `CopiaPlugin`: escribe el JSON en la caché privada de la app y se lo
pasa al menú con el `FileProvider` que ya había, así que no pide permisos. Tira
el archivo anterior cada vez, para no acumular finanzas en la caché.

- En un **navegador** sigue siendo una descarga normal.
- En el móvil con un envoltorio **sin el plugin** se dice la verdad —«esta
  versión no puede guardar la copia»— en vez de fingir.
- La fila dice cuándo fue la última copia y recuerda que **no lleva las fotos de
  los tickets**.
- **Avisa** al abrir la app si hace 14 días o más que no se saca copia (o nunca),
  con más de cinco movimientos, y **una vez al día** como mucho. La fecha vive en
  su propia clave (`split.copia`), fuera del estado: no entra en el archivo ni en
  la migración. Es «la última vez que se sacó», no «la última que llegó a buen
  puerto»: Android no dice si se terminó de guardar.

Ojo con esto: **el archivo de Exportar no lleva los adjuntos**, solo sus ids. Al
importarlo en otro dispositivo el movimiento aparece entero pero sin las
imágenes.

## Traspasos entre cuentas

Mover dinero de la corriente a la hucha **no es un gasto**. El tipo `transfer`
resta de una cuenta y suma en la otra, y queda fuera de totales, categorías,
límites y estadísticas. En la lista se ve como `Cuenta A → Cuenta B`, sin
signo de más ni de menos.

Se hace desde el botón **+** eligiendo la pestaña «Traspaso», o desde
**Planes → Hacer un traspaso**.

## Cuentas compartidas

Una cuenta compartida es una cuenta como las demás, guardada en el móvil como
siempre, con una marca que dice con cuál de la nube va. La app nunca espera a la
nube: se apunta aquí y sube después.

| Archivo | Qué sabe |
| --- | --- |
| `js/data/compartir.js` | La cuenta y sus movimientos: qué falta por subir o bajar. No se conecta a nada |
| `js/data/juntos.js` | Lo demás que es de ella: categorías, programados, límites, apartados |
| `js/nube.js` | Hablar con Firebase. Nada más |
| `js/compartir.js` | Cuándo: al guardar, al volver a la app, cuando la nube avisa |
| `firestore.rules` | Quién puede ver y tocar cada cosa. Es lo único que manda |

Tres reglas por encima de todo:

1. **Nada se borra en la nube porque falte en el móvil.** Solo si lo borras tú.
   Recuperar una copia vieja o vaciar la app no le quita nada a la otra persona.
2. **Si los datos cambian enteros, manda la nube.** Hasta ponerse al día no sube nada.
3. **Lo que es solo tuyo no sube**: etiquetas, fotos, tus otras cuentas y de cuál
   viene un traspaso. Al otro le llega «Traspaso» y el importe, no cuenta
   como gasto ni como ingreso, y solo lo cambia quien lo hizo.

En los datos solo aparecen marcas nuevas, y solo en lo compartido: `compartida` y
`compartidaDesde` en la cuenta; `por`, `quien` y `tras` en lo que apuntó otro. La
versión del esquema no cambia. Lo que se sabe de la nube vive aparte, en
`split.compartir`, y si se pierde se vuelve a preguntar.

**Si los dos cambian lo mismo a la vez**, se queda el último que llega. Entre un
cambio tuyo sin subir y lo que baja, gana el tuyo.

**Todo lo de la cuenta es de todos** los que estén, hasta diez personas, y lo cambia
cualquiera: movimientos, correcciones, programados, lo que espera respuesta, límites,
apartados, el nombre y el tope. Se junta campo a campo: si uno cambia el importe del
alquiler y otro el día, valen los dos cambios. Se quedan fuera los límites que miran
más de una cuenta y los traspasos programados, porque hablan de cuentas que los demás
no ven.

**Las categorías** son de todos desde que se usan en esa cuenta: nombre, icono y color
son los mismos. Las que no se usan en ella no las ve nadie más.

**Se comparte hasta que se quiera**: sin límite, que es lo normal, o hasta un día. Lo
elige quien creó la cuenta y lo puede cambiar después. Al acabar el plazo la cuenta se
suelta sola: cada uno se queda con su copia y con todo lo apuntado, y de la nube se
borra. No depende del reloj de cada móvil: lo cumple la nube, que deja de enseñarla.

**Un programado se apunta una vez**, aunque lo hagan tres móviles: el nombre del
movimiento sale del programado y de la fecha, así que es el mismo. Al abrir la app
esperan a saber qué han hecho los demás antes de apuntar nada.

El mes de cada uno puede empezar en un día distinto. Un límite mensual cuenta con el
mes de quien lo mira.

**Se entra** con Google o con correo y contraseña, y solo hace falta para esto. El
código de invitación tiene diez letras, dura siete días y sirve una vez.

Firebase va en `vendor/firebase` (lo trae `herramientas/firebase.js`) y pesa casi
un mega, así que no se carga hasta que compartes algo.

## Pagos programados

En **Planes → Programados** defines lo que se repite: el alquiler, las
suscripciones, la nómina, el seguro del coche o un traspaso automático a la
hucha.

Cuatro ritmos, que es como se habla:

| Ritmo | Qué se elige |
|---|---|
| **Día** | Cada cuántos días (hasta 30) |
| **Semana** | Qué días de la semana —se pueden marcar varios— y cada cuántas semanas (hasta 8) |
| **Mes** | Qué día del mes y cada cuántos meses (hasta 12) |
| **Año** | Qué día del mes. Es el mismo día, una vez al año |

- El **día del mes llega hasta 31**. Los meses que no lo tengan, cae en su
  último día: un recibo del 31 se cobra el 30 en abril, no en mayo.
- Los días son del **calendario**, no de tu ciclo: si tienes el corte el 25, el
  recibo del día 3 se sigue cobrando el 3. El ciclo manda en lo que se mira; el
  calendario, en lo que se paga.
- Se apuntan **solos** el día que toca, la próxima vez que abras la app. Si has
  estado semanas sin entrar, recupera todo lo pendiente de una vez.
- Cada uno se puede **pausar** sin borrarlo.
- Los que ya se apuntaron son movimientos normales: se pueden editar o borrar
  uno a uno sin tocar la programación.
- Cambiar el ritmo o el «cada cuántos» **empieza a contar de cero**. Si no, al
  pasar algo a semanal se apuntarían de golpe todas las semanas desde una fecha
  vieja.

Por dentro solo hay **tres** reglas —diario, semanal y mensual— y un «cada N».
Con eso sale todo: cada dos semanas es semanal con cada 2, y cada año es mensual
con cada 12. La interfaz ofrece cuatro palabras porque es como se habla, pero
los datos no necesitan un cuarto concepto, y cada concepto de más es una regla
más que puede fallar.

### Cuando no se sabe cuánto va a ser

Hay trabajos en los que no sabes lo que vas a cobrar hasta que cobras, y recibos
que varían un poco cada mes. Para esos la app **no apunta nada sola**: te avisa
el día que toca y te pregunta.

La pantalla de confirmar es una cifra grande y un teclado, como al apuntar un
movimiento: es lo único que estás haciendo ahí.

- Si el programado va **por horas**, se piden horas y no euros. Hacer la
  multiplicación de cabeza cada vez es justo lo que la app tiene que ahorrarte:
  se teclean «18,5» y debajo pone «A 12,00 € la hora · 222,00 €».
- La cifra **viene ya escrita**: la media de lo que de verdad ha entrado por ese
  programado, o lo previsto si todavía no hay historial. Debajo se dice de dónde
  sale, que es lo que importa: encontrarte un número puesto sin saber quién lo ha
  puesto es peor que no tenerlo. Antes era un botón —«poner 1.600 €»—, pero caía
  por debajo del teclado y el caso normal, con diferencia, es haber cobrado
  exactamente lo previsto.
- **La primera tecla la borra entera** y empieza de cero, como un campo que viene
  seleccionado: si vas a escribir otra cifra tiene que costar lo mismo que antes.
  Borrar, en cambio, quita dígito a dígito, por si solo hay que corregir un cero.

### Todavía no lo he cobrado

Un sueldo no cae clavado el día que pone el calendario: cae el 25, o el 26 si el
25 es domingo, o cuando al banco le parece. Sin poder decirlo solo quedaban dos
salidas malas — apuntar un dinero que no está, y ver un saldo que no es el tuyo,
o descartarlo y que no vuelva a preguntar hasta el mes que viene.

**«Todavía no lo he cobrado»** aplaza la pregunta: mañana, en 2 días, en 3 o en
una semana. Y se puede aplazar **tantas veces como haga falta**, porque cada vez
se pisa la fecha anterior.

La tarjeta de Programados trae a la vista **«No lo he cobrado»** (o «No lo he
pagado») y **«Posponer»**, sin pasar por «Confirmar»: nadie busca el no detrás del
sí. Decir que no quita solo esa vez, se puede deshacer y no toca el programado.

Aplazar **no toca la fecha del movimiento**: sigue siendo el día que tocaba
cobrar, y el día que de verdad cobres lo dirás al confirmarlo. Aplazar es no
responder todavía, no responder otra cosa.

Mientras está aplazado no sale por delante —ni la hoja de confirmar ni el aviso
del Resumen— pero **sigue viéndose**, y se puede hacer en cualquier momento:

- En **Movimientos**, su fila dice «Aplazado» y **tocarla lo abre**, aunque no le
  toque hasta pasado mañana. Aplazar es «no me preguntes», no «no me dejes»: si lo
  aplazado no se pudiera abrir a mano, la única salida sería esperar al día que
  dijiste.
- En el **Resumen**, donde estaba la tarjeta con su botón queda una **línea
  discreta** —«Nómina, pasado mañana · Hacerlo ya»— con el que antes vuelva. La
  tarjeta entera sería no haber aplazado nada; desaparecer del todo tampoco vale,
  porque el dinero sigue sin apuntar.

En la fila solo cabe la palabra: medido en un móvil de 360 px, a esa línea le
quedan **107 px** y «vuelve mañana» ya son 112. El día se dice donde hay sitio.

Son dos salidas distintas y hay que poder distinguirlas de un vistazo:

| Botón | Qué significa |
|---|---|
| **Todavía no lo he cobrado** | Pregúntamelo en unos días. Vuelve |
| **Este mes no lo voy a cobrar** | Este ya no llega, olvídalo. Vuelve el mes que viene |

Confundirlas cuesta o un sueldo fantasma o un sueldo perdido.

### Ya lo he cobrado, antes de tiempo

El caso contrario: el 25 cae en domingo y el banco paga el viernes. En la ficha
del programado hay **«Ya lo he cobrado»** («Ya lo he pagado» en un gasto), que lo
apunta **con la fecha de hoy** y marca como hecho el periodo que tocaba, así que
el día 25 ya no vuelve a preguntar. Si el programado pide confirmar el importe,
se pregunta igual: adelantarlo es cambiar el día, no saltarse nada.

Está en dos sitios, porque es de las cosas que se hacen de pasada:

- En **Mi dinero → Programados**, debajo de su fila. Va debajo y no como un
  tercer icono en la fila: con el importe y el de pausar, el subtítulo ya se
  parte en dos líneas en un móvil, y cuarenta y ocho píxeles más lo dejarían en
  tres.
- Y dentro de su **ficha**, para quien llegue por ahí.

Solo se ofrece con el cobro **a diez días o menos**. Ofrecerlo siempre convertía
el botón en una forma cómoda de apuntarse un sueldo de más, y eso en una app de
dinero se paga caro. Diez días cubren de sobra lo que pasa de verdad —un fin de
semana, un puente, una paga que se adelanta por Navidad— y dejan fuera el mes que
viene. La comprobación está en los datos y no solo en el botón: una regla que
vive en la pantalla se la salta el primero que llame por otro camino.

### Lo nuevo nace en blanco

Un programado nuevo **no trae nada elegido**: ni categoría, ni cuenta (salvo que solo
haya una), ni día, ni cada cuánto. Lo que viene puesto parece elegido, y así se
programan cosas en el sitio que no es. Cada línea dice «Elegir» en flojo, y encima del
botón pone lo que falta. Los ejemplos de los campos empiezan por «Ej.» y van finos y
casi transparentes, para que no se lean como algo ya escrito.

Lo mismo en los demás formularios: un **límite** nace sin periodo ni qué gastos
cuentan; una **cuenta**, sin tipo; y al **apuntar** no hay categoría puesta, ni en la
app ni en la ventana del widget. Sí viene puesto lo que casi siempre es así y se ve de
un vistazo: hoy, la hora y la cuenta desde la que apuntas.

**Importe variable se ve siempre**, con un candado mientras «Avisarme antes» esté
apagado. Escondido, nadie sabía que existía.

### Los avisos en el móvil

Un programado puede avisar **el mismo día, uno o dos días antes o una semana
antes**, a la hora que digas. Lo lleva la capa Android con `AlarmManager`, para
que llegue con la app cerrada. La notificación trae sus dos botones: poner el
importe y posponer.

La app decide qué avisos hacen falta (`js/avisos.js`) y manda la lista entera
cada vez que cambia algo: los **ocho próximos** turnos de cada programado, más lo
que hayas pospuesto. Cada uno es un instante concreto, así que lo que marcas como
hecho antes de tiempo ya no avisa.

Las alarmas se pierden al apagar el móvil o al actualizar. Por eso la lista se
guarda también en Android y se vuelve a poner sola en los dos casos.

**Dos permisos, no uno.** Notificar se pide con un diálogo, y solo cuando guardas
un programado que lo necesita. El otro es el de poner la alarma a su hora, que
desde Android 12 se da en los ajustes: si falta, la app lo dice una vez y te
lleva.

## El icono de una cuenta

Veintidós, no cuatro. Con cartera, hucha, billetes y diana todas las cuentas
acababan pareciéndose: una cuenta es **un sitio donde tienes dinero** y cada uno
tiene su forma — el banco, la tarjeta, el sobre de efectivo, la caja fuerte, el
móvil, el bote del viaje, el colchón.

Los diez nuevos están dibujados en el mismo trazo que el resto de la app —24×24,
1,7 px, `currentColor`— para que en una fila se lean como una familia y no como
pegatinas traídas de fuera. Viven en `PATHS`, dentro de `js/ui.js`, como todos
los demás.

La rejilla no lleva el nombre debajo de cada uno: con la etiqueta puesta ocupaba
media hoja y el icono, que es lo que se está eligiendo, quedaba pequeño. El
nombre va en el `aria-label` y en el `title`, así que quien no lo vea lo tiene
igual. El elegido se marca con el acento **y con un aro**, que es una forma: el
color no viaja solo.

### Y si ninguno de los veintidós vale

Debajo de la rejilla hay **Buscar en más iconos**, que abre otros **1.884**:
los de [Lucide](https://lucide.dev), repartidos en trece grupos con nombre en
español —Dinero, Compras, Comida, Casa, Transporte, Viajes, Ocio, Deporte,
Salud, Trabajo, Tecnología, Naturaleza, Símbolos— y buscables **en español**,
que la librería está en inglés y buscar «gasolina» tiene que encontrar el
surtidor.

Se dibujan con el mismo trazo que los de casa porque el envoltorio lo pone la
misma función: de cada SVG solo se guarda lo de dentro y el tamaño, el grosor y
el color los decide `icon()`. Puestos en fila con los veintidós, no se nota
cuál vino de fuera.

**No se cargan al arrancar.** Son 594 KB y la inmensa mayoría de las veces
nadie va a abrir el buscador, así que `js/iconos.js` no está en `index.html`:
lo pide `UI.cargarIconos()` la primera vez que se pulsa el botón, metiendo un
`<script>` en la página. Un `<script>` y no un `fetch` porque la app también se
abre desde `file://`, donde `fetch` no puede leer un archivo de al lado.

Eso deja un cabo suelto: al reabrir la app, una cuenta con un icono de la
librería no lo encontraría y se pintaría el de reserva. Por eso el arranque
mira si alguna cuenta usa un icono que no conoce y, solo entonces, se baja la
librería y repinta. Quien no haya salido de los veintidós no paga nada.

De la búsqueda salen como mucho **120 resultados**. Pintar mil ochocientos
dibujos de golpe no es una lista, es un bloqueo de dos segundos; y quien busca
«coche» no necesita ver el número mil.

La librería no se edita a mano: `js/iconos.js` lo escribe
`herramientas/iconos.js`, que no corre nunca al abrir la app ni al compilar el
APK. Las licencias —Lucide es ISC, y ciento quince de sus iconos vienen de
Feather con MIT— están en `js/LICENCIAS.md`.

## Cuentas y metas

Ambas se crean, editan y borran desde **Planes**.

Borrar una cuenta que tiene cosas dentro **pregunta antes, con las cifras
delante**: «¿Borrar «Efectivo» y todo lo suyo? Se va con ella: 128 movimientos,
3 programados, 1 apartado». Si dices que sí, se va todo junto.

Se va todo a propósito. Dejar los movimientos de una cuenta que ya no existe
descuadraría el saldo total y los dejaría fuera de todas las pantallas, que es
peor que borrarlos: seguirían contando en las cifras sin poder verlos ni
arreglarlos.

El aviso dice además una cosa que no se ve venir: si entre esos movimientos hay
**traspasos**, el traspaso tiene dos cuentas, así que al irse cambia también el
saldo de la otra — dinero que no estabas borrando. Las imágenes de los tickets
que colgaran de esos movimientos se limpian solas en el siguiente arranque.

Una cuenta vacía se borra sin preguntar, que no hay nada que perder. Y no deja
quedarse sin ninguna cuenta.

Cada cuenta lleva **su color**, de la misma paleta de 16 que las categorías, y
se ve como una tarjeta en el carrusel del Resumen. El color va mezclado con
tinta oscura antes de pintarlo (60 % y 38 % en los dos extremos del degradado)
para que el texto blanco pase de 4,5:1 sobre los dieciséis tonos, incluidos los
claros como el amarillo.

## En el móvil

El APK está en la [última release](https://github.com/roblesgg/split/releases/latest).
Se instala bajándolo al teléfono y abriéndolo (Android pedirá permiso para
instalar de origen desconocido). La app va entera dentro: funciona sin internet
y los datos se quedan en el móvil. A partir de ahí, la propia app avisa de las
versiones nuevas.

Para regenerarlo tras cambiar algo, mira `packaging/README.md`.

### Lo que cuenta el banco

`BancoServicio` oye los avisos solo de las apps elegidas, `LectorBanco` saca
importe, sentido y sitio, y `AvisosBanco` guarda la espera **fuera de tus datos**:
hasta que dices que sí no es un movimiento. La categoría la decide
`js/data/banco.js` con lo último que pusiste en ese sitio.

- Ante la duda no se apunta: sin categoría conocida el botón dice «Completar».
- Un aviso que ya tenías, o que es de un programado, lo dice y cambia los botones.
- Un aviso que se entienda mal se añade a `tests/lector.js` antes de arreglarlo.

### Widgets en la pantalla de inicio

| Widget | Qué hace |
|---|---|
| **Añadir gasto** | El principal. El botón y tus tres gastos de siempre, que se apuntan de un toque |
| **Todo tu dinero** | El total y tus cuentas, con el ojo |
| **Tus límites** | El que más aprieta; hacia abajo caben más |
| **Lo próximo** | El siguiente cobro o pago, con su botón |
| **Botones** | Gasto, ingreso, traspaso y programados |

Todos se estiran y se encogen, y cambian de forma en vez de apretarse.

**Son de cristal hasta donde Android deja.** A un widget no le da desenfoque ni
letras propias, y solo admite una docena de vistas contadas. Así que la cara se
dibuja entera en Java (`Lienzo.java`) —la lámina translúcida, la Onest, los
iconos— y encima se ponen huecos invisibles que se pueden tocar. La cara y los
huecos salen del mismo sitio, para que no se descuadren.

**Se animan** con lo único que hay: el widget tiene dos caras, se dibuja en la
que no se ve y se le da la vuelta.

Tocar el botón abre una **ventana rápida** (`GastoActivity`), nativa y de cristal
de verdad desde Android 12: importe, categoría y guardar, sin abrir la app.

#### Cómo llegan los datos, y cómo vuelven

El widget vive fuera de la app y no puede leer sus datos. La app le deja una foto
en céntimos (`js/widgets.js`) y el widget la pinta.

Lo que apuntas en el widget **no toca los datos**: espera en una cola
(`ColaGastos.java`) y la app lo recoge al abrirse o al volver. Primero lo guarda
y después vacía la cola; si algo se tuerce en medio, el id de cada gasto evita que
entre dos veces. Mientras tanto, los widgets ya lo descuentan del total y de los
límites.

### Bloqueo y copias

El **bloqueo** es la puerta de la app, no una caja fuerte: los datos no van
cifrados con el PIN. Se guarda un resumen con sal, nunca el PIN, y el desbloqueo
del propio móvil siempre sirve por si lo olvidas. La huella es la de Android, sin
librerías.

Además de la copia a mano hay una **que va sola con cada cambio**. Es un archivo
por día que se va pisando, y se guardan treinta: siempre está entera la de ayer.
Va dentro de la app en el momento y, si eliges una carpeta, también ahí, al salir
o cada cinco minutos. En tu carpeta solo se tiran las que hizo la app hace más de
treinta días; lo tuyo no se toca. Las fotos de los tickets no van en las copias.

Los ajustes del móvil —el ojo, los avisos, el bloqueo— viven en su propia clave
(`split.ajustes`), fuera de los datos: no entran en las copias ni cambian su forma.

## En el ordenador y en el iPhone

Es la misma app y los mismos archivos. `herramientas/web.js` los copia a `sitio/`,
añade lo que necesita un navegador (`web/`: icono, ficha y copia sin conexión) y
apunta la lista de archivos que se guardan. No compila nada.

**En un ordenador** (desde 1100 px de ancho, `css/pc.css`):

- El menú tiene nombres, con Movimientos y Ajustes a la vista. En el móvil están a
  un toque porque no caben; aquí caben.
- **Lo que tocas se abre al lado.** Un movimiento, un límite o apuntar salen en un
  panel a la derecha y la lista sigue detrás. Se cierra pinchando fuera o con Escape.
- Las listas son tablas: categoría y cuenta en su columna, y en qué se va el dinero
  a la derecha. Filas y letra más pequeñas, porque se señala con un ratón.
- Con ratón, sin teclado de números en pantalla: ya hay uno en la mesa. Un iPad
  tumbado es igual de ancho y sí lo lleva. **N** apunta, **/**
  busca, **1 a 5** van al menú y **Escape** vuelve.
- Las preguntas salen en el centro y no desde abajo.

**En un iPhone** se instala desde Safari, y es lo primero que se propone. No es un
capricho: Safari borra lo que guarda una página si pasan siete días de uso sin
abrirla, y a las que están en la pantalla de inicio no se lo hace. Además, lo
guardado en Safari y en la instalada son cosas distintas, así que hay que
instalarla antes de apuntar nada. Quien siga en Safari lo tiene recordado en Inicio.

No puede hacerlo un botón: Apple no lo permite, y el menú de compartir que sí puede
abrir una página no trae «Añadir a pantalla de inicio». Así que se dice qué tocar
según el navegador y la versión; con el Safari de ahora, además, una flecha señala
los tres puntos. Desde dentro de otra app se copia la dirección para abrirla en Safari.
En Chrome y Edge, móvil u ordenador, sí es un botón, y «Ahora no» se recuerda.

**Los datos viven en cada navegador**, atados a la dirección de la web. Por eso la
dirección no se puede cambiar una vez publicada: quien ya la use empezaría de cero.

Lo que un navegador no puede hacer: widgets, leer los avisos del banco y avisar con
la app cerrada.

## Tus cuentas en todos tus dispositivos

Opcional y apagado de fábrica (Ajustes, «Tus dispositivos»). Entrar para
compartir una cuenta no lo enciende: es un toque aparte, con lo que implica
contado delante.

- **Los datos siguen viviendo en el móvil**, enteros y con la misma forma. La nube
  es otra copia. Se guarda aquí y luego sube, nunca al revés.
- `js/data/sitios.js` decide, sin hablar con nadie, comparando cada cosa con cómo
  estaba la última vez que se vio en la nube. `js/sitios.js` pone el momento y
  `js/nube.js` lo lleva. Lo sabido vive en `split.sitios` y se puede perder.
- **Que algo falte no es haberlo borrado**: solo cuenta lo que se quita con la app
  abierta. Entre borrar y cambiar, gana cambiar. Una cuenta con algo nuevo no se va.
- Importar, vaciar o cargar los de ejemplo **para y pregunta** qué datos valen. De
  los que no se eligen queda copia en «Lo que tenías antes».
- En la nube va en unos cuarenta trozos (`nubes/{uid}/partes`): los movimientos en
  32, repartidos por su nombre, y cada lista en el suyo. Subir es todo o nada.
- No suben las fotos ni la cuenta con la que se abre la app.
- El turno de un programado se llama igual en todos: apuntado en dos, es uno.
- **Antes de subir la versión del esquema** hay que mirar la cabecera de
  `js/data/sitios.js`: lo que baje puede ser de una app anterior. Una app vieja que
  ve datos más nuevos se para y pide actualizar.
- Pruebas: `tests/sitios.js` (varios aparatos y cambios al azar) y
  `tests/nube/sitios.mjs` (navegadores de verdad, en GitHub).

## Actualizaciones

La app avisa sola cuando hay una versión nueva. Al abrirla mira la **última
release de GitHub**; si su etiqueta es posterior a la versión que llevas
dentro, sale una tarjeta arriba del Resumen con **Actualizar** y **Ahora no**.

- Hay **dos APK**: `split.apk`, la normal, y `avisos-split.apk`, que además lee
  los avisos del banco. Play Protect bloquea al instalar desde el navegador
  cualquier app que declare un lector de notificaciones, así que la normal no lo
  lleva. Son la misma app con la misma firma: se instala una encima de la otra, y
  al actualizar cada uno sigue con la suya (`apkFrom` en `js/update.js`).
- La de **Google Play** es una tercera compilación (`SPLIT_TIENDA=1`): lee los
  avisos del banco, pero no pide permiso para instalar paquetes ni se actualiza
  sola (`deTienda` en `js/update.js`), porque de eso se encarga la tienda. Lleva la
  misma firma, así que se puede pasar de una a otra sin desinstalar. El número
  interno sale de la versión (`herramientas/tienda/version.sh`) en las tres.
- Empujar `tienda/vX.Y.Z` la compila y la sube a la **prueba interna**; empujar
  `tienda/ficha` sube los textos y las imágenes de `herramientas/tienda/ficha`.
- Antes de elegir apps del banco sale una hoja que cuenta qué se lee y pide un sí.
- En el móvil, **Actualizar** descarga el APK de esa release y Android
  lo instala encima del que ya tienes. Al estar firmado con la misma clave, **no
  se pierden los datos**.
- En escritorio abre la página de la release, que es donde están los archivos.
- **Ahora no** silencia solo esa versión; la siguiente vuelve a avisar.
- En **Ajustes → Acerca de** se ve la versión instalada y se puede buscar a
  mano en cualquier momento.

Sin conexión no pasa nada: la comprobación falla en silencio y la app sigue
funcionando igual. En el arranque no se pregunta más de una vez cada 6 h.

### Al publicar una versión nueva

Los dos números tienen que coincidir, porque la comparación es entre ellos:

1. Sube `VERSION` en `js/update.js`.
2. Escribe las notas en `.github/release-notes/vX.Y.Z.md` (opcional, pero es lo
   que se ve al actualizar).
3. **Actions → Publicar release → Run workflow**, con la versión sin la «v».
   El workflow corre las pruebas, compila el APK firmado, crea la etiqueta y
   publica la release con los dos APK adjuntos.

El workflow compara la versión que le pides con la de `js/update.js` y se
planta si no coinciden: una app que se anuncia como 1.1.0 mientras la última
release es la 1.2.0 avisaría en bucle de una actualización que ya tienes
puesta.

## Estructura

```
index.html          el armazón y la lista de scripts, en orden
css/                tokens · base (marco y barra) · piezas · hojas · pantallas · charts · pc
fonts/              Onest
js/core, js/data    la aritmética. No sabe nada de pantallas
js/store.js         la fachada de los datos: es lo que usa la interfaz
js/charts           los gráficos
js/ui.js            iconos y avisos
js/app/             base · pintar · importe · piezas · hojas · shell · init
js/screens/         una por pantalla (o por familia)
js/web.js           lo que cambia al abrirla en un navegador
web/                lo que se añade a la web publicada: icono, ficha, sin conexión
js/avisos.js        qué notificaciones hacen falta
js/widgets.js       la foto para los widgets
packaging/          el APK: la capa Android y sus recursos
tests/              node tests/run.js
herramientas/       la librería de iconos y la prueba en un emulador
```

### Cómo encajan las piezas

Sin build y sin módulos ES, porque la app tiene que abrirse con doble clic desde
`file://`. Los scripts son clásicos y se cargan en orden, y cada capa tiene un
espacio común donde sus archivos se leen entre ellos, más una fachada que es lo
único que ve el resto:

| Capa | Espacio común | Fachada |
|---|---|---|
| Datos | `window.Datos` | `window.Store` |
| Gráficos | `window.Graficos` | `window.Charts` |
| Interfaz | `window.App` | — |

En la interfaz no hay fachada porque no hay nadie fuera: `window.App` es a la vez
el espacio común y lo que llama la capa Android: el botón atrás (`App.atras()`) y
lo que piden los widgets y las notificaciones (`App.desdeFuera({…})`).

**Una pantalla** se registra con `A.pagina("nombre", { nace, pinta, tras })`:
`nace` da su estado propio y `pinta` devuelve su HTML. Se abre con `A.abre` y se
apila; volver es quitar la de arriba. Después de cambiar un dato se llama a
`A.repinta()`, que vuelve a pedir el HTML y lo **compara** con lo que hay
(`js/app/pintar.js`): solo se toca lo que ha cambiado, y por eso las barras crecen
y las cifras cambian en vez de parpadear.

**Un botón** no lleva manejador: lleva `data-a="accion"` y, si hace falta,
`data-v="valor"`. La acción se registra con `A.accion("accion", fn)`. Un campo de
texto lleva `data-i` y se registra con `A.entrada`.

**Los trozos que se repiten** —panel, fila, ficha, interruptor, teclado— están en
`js/app/piezas.js`, con el mismo nombre que su clase en `css/piezas.css`. Antes de
inventar uno, mira ahí.

## Las pruebas

```
node tests/run.js
```

Sin dependencias y sin navegador, igual que la app: los archivos son scripts
clásicos, así que la prueba los lee y los evalúa como haría el navegador.

Lo que hay ahí es **la aritmética**, que es lo que no se ve y lo que más duele
cuando falla: los ciclos, los límites de cuenta, los apartados y el calendario
de los programados. Lo que se ve en pantalla se comprueba abriendo la app, que
para eso se abre con doble clic.

Y **la migración**, que es lo único de todo el proyecto que no tiene segunda
oportunidad: si se pierde algo, se pierde en el móvil de alguien que ya tenía
sus datos dentro. Por eso no se comprueba paso a paso sino de punta a punta —un
estado real de la versión publicada entra, sale en el esquema de hoy, y se
cuenta que siga estando todo— más el camino largo desde la primera versión de
todas, que es lo que tiene quien no actualiza desde hace un año. Y que migrar
dos veces no cambie nada, porque abrir la app veinte veces migra veinte veces.

Para lo que se ve en un Android de verdad está el workflow **Probar en el móvil**:
compila la app de prueba, la recorre en un emulador —widgets, ventana rápida,
notificación, teclado, botón atrás— y deja las capturas para mirarlas. No publica
nada ni usa la clave de firma.

Para la web está **Probar la web**: la abre con los motores de Chrome y de Safari
en un ordenador, un iPhone y un iPad, y comprueba que abre sin conexión y que una
versión nueva entra sin tocar los datos.

Las pruebas corren también en el workflow de publicación, **antes** de compilar
el APK: una migración rota no llega a una release.

## El lenguaje visual

Todo sale de `css/tokens.css`. Si un color o una medida no está ahí, no se usa.

- **La pared** es lo que se ve a través del cristal: gris plata con luces suaves de
  día, casi negro con reflejos de noche. Lleva relieve a propósito, porque un
  cristal sobre un fondo liso no se distingue de una caja.
- **El cristal** es translúcido y tiene canto: un filo de luz arriba, la luz que se
  junta por dentro del borde y una sombra abajo. Es lo que le da grosor.
- **La lente.** La barra de abajo dobla de verdad lo que pasa por detrás
  (`js/app/lente.js`): un mapa del tamaño justo de la barra desplaza cada punto,
  casi nada en el centro y mucho en el borde. Solo se pone ahí, que es donde hay
  algo pasando por debajo. Si el móvil no llega a dibujarla con soltura, se quita
  sola y queda el desenfoque.
- **La tarjeta** de cada cuenta es la única superficie oscura de día, teñida con el
  color de la cuenta muy bajado de tono.
- **La tinta manda.** El botón principal de cada pantalla es tinta maciza, uno solo
  por pantalla y siempre abajo.

### La marca

Dos monedas y lo que las separa, en el cristal de la app: la pieza, la barra ahumada
y las monedas, una de tinta y otra de cobre. La dibuja `herramientas/marca.py`, en
claro y en oscuro, y de ahí salen también los iconos de Android. El original, en
cerámica, está en `docs/marca/original`.

Dentro de la app la pone `P.marca(lado)` y solo aparece al abrir con bloqueo y en la
guía del primer día.

### Tamaños

Lo que se pulsa mide **44 px o más**. Los botones principales, 62. Las filas, 66.
La letra pequeña no baja de 13,5 px salvo los rótulos de la barra y los ejes de
los gráficos.

Las esquinas van con el tamaño: 26 en un segmento, 34 en un panel, 42 en una
tarjeta, 44 en una hoja.

### Lo que no se hace

- Emojis en la interfaz. Las categorías llevan iconos de trazo.
- Degradados de colores, neones ni sombras de colores.
- Dos botones principales en la misma pantalla.
- Un control del sistema porque es más rápido de poner.

## Sobre los colores de los gráficos

La paleta de series está validada para daltonismo y contraste contra las
superficies reales de este tema (`#ECEDF1` en claro, `#22242A` en oscuro): pasa
banda de luminosidad, croma, separación CVD y contraste en los dos modos.

En claro hay cuatro colores por debajo de 3:1 sobre el gris. Por eso todos los
gráficos llevan **etiquetas visibles y vista de tabla**: el color nunca es el
único canal que transporta el dato.

El **rosco** es un caso de eso mismo. El anillo es fino y con las puntas
redondeadas —grueso y a tope parecía una tarta de los noventa, y le comía el
sitio a la cifra del centro, que es lo que primero se busca—, los trozos van
separados para distinguirse sin depender del color, lo que no llega al 3 % se
junta en **«Otras»** (ocho rayas de medio grado no informan de nada) y **debajo
va la leyenda**: punto, nombre, su parte y los euros. En Análisis no la lleva,
porque ahí debajo está ya la lista entera y sería decir dos veces lo mismo.

El gráfico de Historial no usa la paleta categórica sino la forma de **énfasis**:
la serie que cuenta va en tinta y el contexto en un gris validado a 3:1. Es lo
que le permite quedarse en blanco y negro sin perder identidad.

## Cómo se calcula la proyección del ciclo

La típica regla de tres (*gastado ÷ días transcurridos × días del ciclo*)
miente: el alquiler y las cuotas caen al principio, así que al octavo día el
ritmo aparente se dispara y proyecta cifras absurdas.

En su lugar `projectedExpense()` mide la **forma** real de tu gasto: qué
fracción del total llevabas gastada a esta misma altura del ciclo en los 6
anteriores. Si al octavo día sueles llevar el 45 %, lo gastado hasta hoy se
divide entre 0,45. Los fijos ya pagados no se duplican. Sin historial
suficiente, cae al reparto lineal.

## Lo que todavía no hace

- **Avisar con la app cerrada** de lo que apunta la otra persona. Haría falta un
  servidor que lo mande; hoy se ve al abrirla.
- **Llevar tus cuentas del móvil al ordenador solas.** Entre dispositivos solo
  viajan las cuentas compartidas; el resto se pasa con una copia.
- **Las estadísticas nuevas.** Análisis tiene las de siempre con el traje nuevo.
- **Más de una moneda.**

## Datos

Arranca en blanco: una cuenta, sin movimientos (ver «La primera vez que se
abre»). Para probar la app ya cargada, hay ~340 movimientos de ejemplo de 13
meses, generados de forma determinista, disponibles en **Ajustes → Copia de seguridad
→ Datos de ejemplo**. Para volver al punto de partida (una cuenta, sin nada): el botón de al lado,
**Vaciar todo**.

El estado guardado se migra solo al abrir una versión nueva (`migrate()` en
`js/data/state.js`), así que actualizar la app no te borra nada.

Los adjuntos viven aparte, en IndexedDB. Al arrancar se barren los que ya no
cuelgan de ningún movimiento, para que borrar un gasto no deje su foto ocupando
sitio para siempre.

Todo vive en tu dispositivo. Salvo lo que compartas, no hay servidor detrás y tus datos
no salen de aquí. La única conexión que hace la app es preguntarle a GitHub si
hay una versión nueva (ver «Actualizaciones»), y en esa llamada no va nada tuyo.
