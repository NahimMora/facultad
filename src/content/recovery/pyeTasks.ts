import { has, normalize, numberIn, type Criterion, type RecoveryTask } from '../../lib/recoveryGrading';
import { oneSampleT, twoSampleT, sampleWithSummary, leveneTest, contingencyTest, type Tail } from '../../lib/statistics';
import { numericWork } from '../../lib/arithmetic';

export const fmt=(x:number,d=4)=>Number(x.toFixed(d)).toString().replace('.',',');
const criterion=(id:string,label:string,points:number,test:(s:string)=>boolean,feedback:string,critical=false,kind:Criterion['kind']='conceptual'):Criterion=>({id,label,points,test,feedback,critical,kind});
const calc=(s:string,...values:number[])=>/[=]/.test(s)&&values.every(v=>numberIn(s,v,.0011));
const context=(s:string,words:string[])=>words.every(w=>normalize(s).includes(normalize(w)));
const nearNumber=(s:string,anchor:RegExp,value:number)=>{const t=normalize(s),m=anchor.exec(t);return !!m&&numberIn(t.slice(m.index,m.index+140),value);};
const correctLine=(s:string,a:number,b:number)=>{
  const m=normalize(s).match(/=\s*(-?\d+(?:\.\d+)?)\s*([+-])\s*(\d+(?:\.\d+)?)\s*\*?\s*x/);
  return !!m&&Math.abs(Number(m[1])-a)<.0011&&Math.abs((m[2]==='-'?-1:1)*Number(m[3])-b)<.0011;
};
const populationHyp=(s:string,label:string,op:string,mu0:number)=>{
  const match=normalize(s).match(new RegExp(`${label}\\s*:?\\s*mu\\s*${op}\\s*(mu0|-?\\d+(?:\\.\\d+)?)`));
  return !!match&&(match[1]==='mu0'||Math.abs(Number(match[1])-mu0)<.0001);
};
const decision=(s:string,reject:boolean)=>{
  const t=normalize(s),negative=/no\s+(?:se\s+)?rechaz(?:o|amos|ar|a)\s+h\s*0/g;
  const no=negative.test(t),yes=/(?:se\s+)?rechaz(?:o|amos|ar|a)\s+h\s*0/.test(t.replace(negative,''));
  return reject?yes&&!no:no&&!yes;
};
const comparison=(s:string,p:number,alpha:number)=>{
  const t=normalize(s),expected=p<=alpha?['<','<=','=']:['>','>='];
  const m=t.match(/\bp\s*(?:=\s*\d*\.?\d+\s*)?([<>]=?|=)\s*(?:(?:alfa|alpha)\s*(?:=\s*)?)?(\d*\.?\d+|alfa|alpha)/g)??[];
  return m.some(v=>{const op=v.match(/[<>]=?|=(?=[^=]*$)/)?.[0];const opMatch=v.match(/([<>]=?)\s*(?:(?:alfa|alpha)\s*(?:=\s*)?)?(\d*\.?\d+|alfa|alpha)\s*$/);return !!opMatch&&expected.includes(opMatch[1])&&(opMatch[2]==='alfa'||opMatch[2]==='alpha'||Math.abs(Number(opMatch[2])-alpha)<.00001)||p===alpha&&op==='=';});
};
const probability=(s:string,df:number,t:number,tail:Tail)=>{
  const text=normalize(s),m=text.match(/p\s*\(\s*(\|?t(?:_?(\d+))?\|?)\s*(<=|>=|<|>)\s*(-?\d+(?:\.\d+)?)/);
  if(!m)return false;
  if(m[2]&&Number(m[2])!==df)return false;
  if(!m[2]&&!has(s,/gl|libertad/))return false;
  const event=tail==='two'?m[1].includes('|')&&m[3].startsWith('>'):m[3].startsWith(tail==='left'?'<':'>');
  return event&&Math.abs(Number(m[4])-(tail==='two'?Math.abs(t):t))<.0011;
};
const evidence=(s:string,reject:boolean)=>{
  const negative=has(s,/no (?:hay|existe|existen|se dispone de).{0,30}(?:evidencia|prueba)|evidencia.{0,20}insuficiente|no (?:es|son) suficiente/);
  return reject?has(s,/(?:hay|existe|existen|suficiente)\s+(?:evidencia|evidencias)|evidencia\s+(?:estadistica\s+)?suficiente/)&&!negative:negative;
};
const tails:Record<Tail,{symbol:string;word:string;prob:string}>={left:{symbol:'<',word:'izquierda',prob:'<='},right:{symbol:'>',word:'derecha',prob:'>='},two:{symbol:'!=',word:'bilateral',prob:'|T| >='}};

function regression(id:string,subject:string,x:string,y:string,xunit:string,yunit:string,a:number,b:number,r:number,range:[number,number],original=false):RecoveryTask {
  const r2=original ? .9171 : r*r;
  const reliable=range[0]<=0&&range[1]>=0;
  const change=b>0?'aumenta':'disminuye';
  return {id,skill:'regresion',title:'Leer e interpretar una regresión',original,
    story:`${subject} X representa ${x}, medido en ${xunit}; Y representa ${y}, medido en ${yunit}. El rango observado de X es [${range.join('; ')}]. Interpretá el modelo sin atribuir causalidad.`,
    table:{head:['Fila / indicador','Estimación'],rows:[['Constante',fmt(a)],['X',fmt(b)],['R (magnitud)',fmt(Math.abs(r))],['R²',fmt(r2)]]},parts:[
      {id:'a',prompt:'a) Escribí la recta y explicá la pendiente, con las unidades de X e Y.',requiresWork:true,
        model:`ŷ = ${fmt(a)} ${b>=0?'+':'−'} ${fmt(Math.abs(b))}x. Por cada unidad de X (${xunit}), ${y} ${change} en promedio ${fmt(Math.abs(b))} ${yunit}. El coeficiente de X es la pendiente; la constante es el intercepto.`,criteria:[
          criterion('recta','Recta con intercepto y pendiente en su lugar',3,s=>correctLine(s,a,b),'Escribí ŷ=a+b·x con los dos coeficientes y su signo.',false,'numérico'),
          criterion('pendiente','Cambio medio correcto y dirección',3,s=>nearNumber(s,new RegExp(change),Math.abs(b))&&has(s,/promedio|medio|media|espera/),'La fila del predictor indica el cambio medio; no uses la constante.',true),
          criterion('unidades','Unidad de incremento y unidad de respuesta',2,s=>context(s,[xunit,yunit])&&has(s,/por cada|por un|unidad/),'Nombrá ambas unidades, incluida la escala de X.',true,'redacción') ]},
      {id:'b',prompt:'b) Evaluá el ajuste, distinguí R de R² y explicá la variabilidad explicada. No generalices fuera del rango.',requiresWork:true,
        model:`R² = ${fmt(r2)}; R² × 100 = ${fmt(r2*100,2)}%. El modelo explica ese porcentaje de la variabilidad de ${y}. La asociación lineal tiene magnitud ${fmt(Math.abs(r))}; el ajuste es ${r2>.5?'alto':'bajo'} según el criterio orientativo del curso. El pronóstico se limita al rango observado y no prueba causalidad.`,criteria:[
          criterion('r2','R² convertido a porcentaje, con cálculo',3,s=>calc(s,r2)&&numberIn(s,r2*100,.02)&&has(s,/100|%/),'Multiplicá R² por 100; R y R² son magnitudes distintas.',false,'numérico'),
          criterion('variabilidad','Interpretación sobre la variabilidad de Y',3,s=>has(s,/variab|variacion/,/explica/)&&context(s,[y]),'Explicá variabilidad de la variable respuesta, no porcentaje de individuos.',true,'redacción'),
          criterion('ajuste','Valoración del ajuste y límite de uso',2,s=>has(s,r2>.5?/alto|buen|fuerte/:/bajo|mal|debil/,/rango|observad|interpol/),'Valorá el ajuste dentro del rango observado, no como una garantía universal.') ]},
      {id:'c',prompt:'c) Interpretá el intercepto. Separá significado conceptual y confiabilidad según el rango.',requiresWork:true,
        model:`Al evaluar x = 0, ŷ(0) = ${fmt(a)} ${yunit}: es ${y} estimado cuando ${x} vale cero. ${reliable?'Cero está dentro del rango observado: es una interpolación; no hay objeción por extrapolación. Eso no garantiza precisión perfecta.':'Cero queda fuera del rango observado: es extrapolación y la predicción no es confiable. No corresponde declarar imposible el valor por defecto.'}`,criteria:[
          criterion('intercepto','Valor en X=0 y significado contextual',4,s=>calc(s,0,a)&&context(s,[y])&&has(s,/estimad|esperad|modelo/),'Sustituí X=0 y nombrá la variable Y: no cambies el fenómeno estudiado.',false,'numérico'),
          criterion('rango','Confiabilidad diferenciada del sentido conceptual',4,s=>has(s,reliable?/dentro/:/fuera/,reliable?/interpol/:/extrapol/,reliable?/rango/:/no.*confiable|poco.*confiable/),'Decidí si cero pertenece al rango. Fuera del rango, el problema es la extrapolación.',true) ]},
    ]};
}

interface Groups { id:string; story:string; dependent:string; factor:string; levels:[string,string]; paired?:boolean; unknownNormal?:boolean; original?:boolean; a?:{mean:number;sd:number;n:number}; b?:{mean:number;sd:number;n:number}; tail:Tail }
function groups(d:Groups):RecoveryTask {
  const paired=!!d.paired, unknown=!!d.unknownNormal;
  const samples=d.a&&d.b?[sampleWithSummary(d.a.mean,d.a.sd,d.a.n),sampleWithSummary(d.b.mean,d.b.sd,d.b.n)]:undefined;
  const levene=samples?leveneTest(samples):undefined;
  const pLevene=levene?.p;
  const meanHyp=paired?'H0: mu_d = 0; H1: mu_d != 0. d = después − antes.':`H0: mu_A ${d.tail==='left'?'>=':'<='} mu_B; H1: mu_A ${tails[d.tail].symbol} mu_B. A=${d.levels[0]}, B=${d.levels[1]}.`;
  const result=d.a&&d.b?twoSampleT(d.a,d.b,(pLevene??0)>.05,d.tail):null;
  const gate=(s:string)=>context(s,[d.dependent,d.factor,...d.levels])&&has(s,new RegExp(`(?:vd|variable dependiente)(?:\\s+(?:cuantitativa|medida))?\\s*:\\s*${normalize(d.dependent)}`),new RegExp(`factor(?:\\s+cualitativo)?\\s*:\\s*${normalize(d.factor)}`));
  const normalModel=unknown?'La normalidad no está informada: revisar gráficos y Shapiro-Wilk (H0: normalidad; H1: no normalidad) antes de elegir un contraste paramétrico. Sin ese resultado, la elección y conclusión quedan condicionadas.':'Se supone normalidad '+(paired?'de las diferencias.':'en ambas poblaciones.');
  const varianceModel=paired?'Uso t para muestras apareadas. No corresponde Levene para comparar dos grupos independientes: se analiza la diferencia dentro de cada unidad.':`Primero Levene: H0: sigma_A² = sigma_B²; H1: sigma_A² != sigma_B². ${pLevene===undefined?'Sin salida no invento su resultado. Si no rechazo uso Student con varianzas iguales; si rechazo uso Welch.':`p_Levene = ${fmt(pLevene)} ${pLevene>.05?'>':'<'} 0,05: ${pLevene>.05?'no rechazo homogeneidad; uso Student agrupada':'rechazo homogeneidad; uso Welch'}.`}`;
  let numericModel=' No hay datos suficientes para calcular un estadístico y una decisión numérica.';
  if(result&&d.a&&d.b){
    const a=d.a,b=d.b,va=a.sd**2/a.n,vb=b.sd**2/b.n;
    const standardError=(pLevene??0)>.05
      ?`sp² = ((${a.n}−1)×${fmt(a.sd)}²+(${b.n}−1)×${fmt(b.sd)}²)/(${a.n}+${b.n}−2) = ${fmt(((a.n-1)*a.sd**2+(b.n-1)*b.sd**2)/(a.n+b.n-2))}. SE = sqrt(sp²×(1/${a.n}+1/${b.n})) = ${fmt(result.se)}. gl = ${a.n}+${b.n}−2 = ${result.df}.`
      :`SE = sqrt(${fmt(a.sd)}²/${a.n}+${fmt(b.sd)}²/${b.n}) = ${fmt(result.se)}. gl = (${fmt(va)}+${fmt(vb)})²/(${fmt(va)}²/(${a.n}−1)+${fmt(vb)}²/(${b.n}−1)) = ${fmt(result.df)} (Welch).`;
    numericModel=` ${standardError} Con A−B, t = (${fmt(a.mean)} − ${fmt(b.mean)}) / ${fmt(result.se)} = ${fmt(result.t)}; p = P(T_${fmt(result.df)} ${tails[d.tail].prob} ${fmt(result.t)} | H0) = ${fmt(result.p)} (${tails[d.tail].word}). Al 5%, ${result.p<=.05?'rechazo':'no rechazo'} H0; ${result.p<=.05?'hay':'no hay'} evidencia suficiente para concluir que ${d.dependent} ${d.tail==='left'?'es menor':'es mayor'} con ${d.levels[0]}.`;
  }
  return {id:d.id,skill:'dos-medias',title:paired?'Reconocer un diseño apareado':'Comparar dos métodos sin omitir supuestos',original:d.original,audit:samples&&levene?{samples,...levene}:undefined,story:d.story+` Notación: A=${d.levels[0]}, B=${d.levels[1]}; usá mu_A y mu_B (o mu_d para diferencias apareadas).`+(result?` Datos de A: xbar=${fmt(d.a!.mean)}, s=${fmt(d.a!.sd)}, n=${d.a!.n}; B: xbar=${fmt(d.b!.mean)}, s=${fmt(d.b!.sd)}, n=${d.b!.n}. Levene p=${fmt(pLevene!)}. Usá alfa=0,05.`:''),parts:[
    {id:'a',prompt:'a) Identificá VD, factor y niveles; justificá el diseño y los supuestos. Si omitís VD, factor o niveles, este subítem vale cero.',requiresWork:true,gate,
      model:`VD cuantitativa: ${d.dependent}. Factor cualitativo: ${d.factor}; niveles: ${d.levels.join(' y ')}. ${paired?'Son las mismas unidades antes y después: muestras apareadas.':'Son unidades distintas en cada grupo: muestras independientes por el diseño, no por la normalidad.'} ${normalModel}`,criteria:[
        criterion('variables','VD, factor y ambos niveles explícitos',5,gate,'Incluí el nombre de la medida, el factor y los dos niveles.',true,'redacción'),
        criterion('diseno','Independencia o apareamiento por las unidades observadas',4,s=>has(s,paired?/aparead|paread|dependient/:/independient/,paired?/mismas|mismos|cada unidad/:/distint|diferentes|separad/),'La normalidad no determina el diseño; describí quién fue medido.',true),
        criterion('normalidad','Normalidad dada o evaluación pendiente',3,s=>has(s,/normal/)&&(unknown?has(s,/shapiro|grafico/,/no.*inform|sin.*resultado|condicion/):has(s,/supone|supuesto|dada|asum/)),'Indicá si la normalidad está dada; si falta, no la inventes.') ]},
    {id:'b',prompt:'b) Escribí todas las hipótesis auxiliares y principales; elegí Student/Welch o apareadas. Si hay datos, desarrollá t, gl, p, decisión y conclusión.',requiresWork:true,
      model:`${varianceModel} ${meanHyp}${numericModel}`,criteria:[
          criterion('auxiliares','Hipótesis auxiliares y procedimiento previo',4,s=>paired?has(s,/diferenc/,/no.*levene/):has(s,/levene/,/h0\s*:\s*sigma_[ab](?:²|\^2|2)?\s*=\s*sigma_[ab]/,/h1\s*:\s*sigma_[ab](?:²|\^2|2)?\s*!=\s*sigma_[ab]/),'En independientes, explicitá H0/H1 de Levene; en apareadas analizá diferencias.',true),
          criterion('hipotesis','Hipótesis de medias con dirección correcta',4,s=>has(s,/h0/,/h1/,/mu/)&&(paired?has(s,/h0\s*:\s*mu_d\s*=\s*0/,/h1\s*:\s*mu_d\s*!=\s*0/):has(s,new RegExp(`h1\\s*:\\s*mu_a\\s*${d.tail==='left'?'<(?![=])':'>(?![=])'}\\s*mu_b`))&&has(s,new RegExp(`h0\\s*:\\s*mu_a\\s*${d.tail==='left'?'>=':'<='}\\s*mu_b`))||has(s,new RegExp(`h1\\s*:\\s*mu_b\\s*${d.tail==='left'?'>(?![=])':'<(?![=])'}\\s*mu_a`))&&has(s,new RegExp(`h0\\s*:\\s*mu_b\\s*${d.tail==='left'?'<=':'>='}\\s*mu_a`))),'Definí qué población ocupa cada posición y planteá H1 de acuerdo con el objetivo.',true),
        criterion('metodo','Elección justificada y resultado sin inventar',4,s=>result?has(s,(pLevene??0)>.05?/student/:/welch/)&&calc(s,result.t)&&numberIn(s,result.df,.02)&&numberIn(s,result.p,.0002)&&decision(s,result.p<=.05)&&evidence(s,result.p<=.05):paired?has(s,/aparead|paread/,/sin.*datos|no hay.*datos|no.*suficiente/):has(s,/student/,/welch/,/si|condicion/,/sin.*salida|no.*resultado|no.*datos/),'Con datos, incluí cálculo, gl, p y conclusión. Sin datos, explicá las ramas y dejá la decisión pendiente.',false,'numérico') ]},
  ]};
}

function chi(id:string,v1:string,v2:string,rows:number,cols:number,p:number,alpha:number,original=false):RecoveryTask {
  const strength=p===.02?6:p===.18?3:p===.04?5:7;
  const counts=Array.from({length:rows},(_,i)=>Array.from({length:cols},(_,j)=>20+strength*(i%2===j%2?1:-1)));
  const calculated=original?undefined:contingencyTest(counts);
  if(calculated)p=calculated.p;
  const df=(rows-1)*(cols-1), reject=p<=alpha;
  return {id,skill:'chi',title:'Asociación entre dos variables categóricas',original,
    story:`Se estudia la asociación entre ${v1} (${rows} categorías) y ${v2} (${cols} categorías), con n=${calculated?.n??300}. Las observaciones son independientes. Se verificaron frecuencias esperadas adecuadas. El nivel mínimo de significación observado es ${fmt(p)}. Trabajá con alfa=${fmt(alpha)}.`,
    table:calculated?{head:['Fila',...Array.from({length:cols},(_,j)=>`C${j+1}`),'Total'],rows:[...counts.map((row,i)=>[`F${i+1}`,...row.map(String),String(calculated.rows[i])]),['Total',...calculated.cols.map(String),String(calculated.n)]]}:undefined,
    parts:[
      {id:'a',prompt:'a) Escribí solo H1 con los nombres completos de ambas variables y nombrá el contraste.',
        model:`H1: ${v1} está asociada con ${v2}. Se aplica chi-cuadrado de independencia porque son dos variables categóricas, observadas en una tabla de contingencia.`,criteria:[
          criterion('h1','Solo H1, con ambas variables exactas',2,s=>has(s,/h1/,/asocia|relacion|dependen/)&&!has(s,/h0/)&&context(s,[v1,v2]),'No escribas «frecuencia e interacción»: identificá ambas variables y solo H1.',true,'redacción'),
          criterion('test','Prueba y tipo de variables',1,s=>has(s,/chi|ji|χ/,/categori|cualitativ/),'Chi-cuadrado de independencia: dos variables categóricas.') ]},
      {id:'b',prompt:`b) Calculá los grados de libertad. Escribí también cómo se obtiene una frecuencia esperada.${calculated?' Calculá E11 con los marginales de la tabla.':''}`,requiresWork:true,
        model:`gl = (${rows}−1) × (${cols}−1) = ${df}. Para cada celda, Eij = total de su fila × total de su columna / total general.${calculated?` E11 = ${calculated.rows[0]} × ${calculated.cols[0]} / ${calculated.n} = ${fmt(calculated.expected[0][0])}. Chi² = suma de (observada−esperada)²/esperada = ${fmt(calculated.statistic)}; p de cola derecha = ${fmt(p)}.`:''}`,criteria:[
          criterion('gl','Fórmula y sustitución de gl',2,s=>calc(s,rows,cols,df)&&has(s,/gl|libertad/),'Usá (filas−1)(columnas−1), mostrando la sustitución.',false,'numérico'),
          criterion('esperada','Frecuencia esperada por marginales',1,s=>has(s,/fila/,/columna/,/total/,/\*|×|por|multiplic/,/\/|divid/)&&(!calculated||numberIn(s,calculated.expected[0][0],.001)),'Eij = total fila × total columna / n; si hay tabla, sustituí los marginales.') ]},
      {id:'c',prompt:'c) Identificá p, comparalo con alfa y concluí en contexto. ¿Qué cola usa chi-cuadrado?',requiresWork:true,
        model:`p = ${fmt(p)} ${reject?'≤':'>'} alfa = ${fmt(alpha)}; ${reject?'rechazo':'no rechazo'} H0. Al ${fmt(alpha*100)}%, ${reject?'hay':'no hay'} evidencia suficiente para concluir asociación entre ${v1} y ${v2}. Chi-cuadrado usa la cola derecha. ${reject?'La asociación no demuestra causalidad.':'No rechazar no demuestra independencia.'}`,criteria:[
          criterion('decision','Comparación y decisión correctas',2,s=>numberIn(s,p,.00006)&&numberIn(s,alpha,.000001)&&comparison(s,p,alpha)&&decision(s,reject),'Compará el p-valor con alfa y decidí sobre H0.',true,'numérico'),
          criterion('conclusion','Conclusión completa sin afirmar H0',2,s=>context(s,[v1,v2])&&evidence(s,reject)&&has(s,/derecha/),'Nombrá las variables, el grado de evidencia y la cola derecha.',true,'redacción') ]},
    ]};
}

function one(id:string,variable:string,unit:string,n:number,mean:number,sd:number,mu0:number,tail:Tail,alpha:number,original=false):RecoveryTask {
  const r=oneSampleT(mean,mu0,sd,n,tail), reject=r.p<=alpha, ts=tails[tail];
  const h0=tail==='left'?'>=':tail==='right'?'<=':'=';
  const target=tail==='left'?'menor':tail==='right'?'mayor':'diferente';
  const pv=tail==='two'?`P(|T_${r.df}| >= ${fmt(Math.abs(r.t))} | H0)`:`P(T_${r.df} ${ts.prob} ${fmt(r.t)} | H0)`;
  return {id,skill:'una-media',title:'Una media: de los datos al p-valor',original,
    story:`Se busca verificar si la media poblacional de ${variable} es ${target} que ${fmt(mu0)} ${unit}. Una muestra aleatoria de ${n} unidades independientes da xbar=${fmt(mean)} ${unit}, s=${fmt(sd)} ${unit}. Sigma es desconocido; se supone normalidad. Usá alfa=${fmt(alpha)}.`,
    warning:original?'El encabezado del parcial dice 4%, pero el inciso b pide 5%. Acá se respeta el 5% de b y se comprueba también el 4%; la decisión coincide.':undefined,
    table:{head:['Salida simulada','df','Probabilidad'],rows:[[ts.word,r.df.toString(),fmt(r.p)],[ts.word,n.toString(),fmt(studentAlternative(r.t,n,tail))],[tail==='left'?'derecha':'izquierda',r.df.toString(),fmt(oneSampleT(mean,mu0,sd,n,tail==='left'?'right':'left').p)],[tail==='left'?'derecha':'izquierda',n.toString(),fmt(studentAlternative(r.t,n,tail==='left'?'right':'left'))]]},parts:[
      {id:'a',prompt:'a) Definí mu, mu0, xbar, s y n. Planteá H0/H1 y justificá por qué es una t de una población.',requiresWork:true,
        model:`mu representa la media poblacional de ${variable}; mu0=${fmt(mu0)} es el valor de referencia. xbar=${fmt(mean)} es la media muestral; s=${fmt(sd)} y n=${n}. H0: mu ${h0} ${fmt(mu0)}; H1: mu ${ts.symbol} ${fmt(mu0)}. Es una t de una población porque sigma es desconocido, se estima con s y se supone normalidad.`,criteria:[
          criterion('parametros','Parámetro, referencia y estadísticos separados',4,s=>has(s,/mu/,/poblacional/,/xbar|media muestral/,/s\s*=/,/n\s*=/)&&[mu0,mean,sd,n].every(v=>numberIn(s,v)),'Hay una sola media poblacional: xbar es de la muestra.',true),
          criterion('hipotesis','H0 y H1 con el parámetro y dirección correcta',3,s=>populationHyp(s,'h0',h0,mu0)&&populationHyp(s,'h1',tail==='two'?'!=':tail==='left'?'<(?![=])':'>(?![=])',mu0),'Escribí H0 con igualdad y H1 según el objetivo; no uses xbar como parámetro.',true),
          criterion('test','Prueba y supuestos',1,s=>has(s,/t\b|student/,/una (?:poblacion|muestra)/,/desconoc/,/normal/),'Justificá Student por sigma desconocido y normalidad, con una sola población.') ]},
      {id:'b',prompt:'b) Mostrá fórmula, sustitución y valor de t; gl, cola, probabilidad p bajo H0, comparación y conclusión. Elegí la salida coherente.',requiresWork:true,
        model:`t = (xbar−mu0)/(s/raiz(n)) = (${fmt(mean)}−${fmt(mu0)})/(${fmt(sd)}/raiz(${n})) = ${fmt(r.t)}. gl = n−1 = ${r.df}. Cola ${ts.word}. p = ${pv} = ${fmt(r.p)}, bajo H0 en el límite mu=${fmt(mu0)}: probabilidad de un estadístico tan extremo o más en la dirección de H1. p ${reject?'≤':'>'} alfa=${fmt(alpha)}; ${reject?'rechazo':'no rechazo'} H0. ${reject?'Hay':'No hay'} evidencia suficiente para concluir que la media de ${variable} es ${target} que ${fmt(mu0)} ${unit}.${original?' También p > 0,04: al 4% tampoco rechazo.':''}`,criteria:[
          criterion('calculo','Fórmula, sustitución y t',4,s=>calc(s,mean,mu0,sd,n,r.t)&&numericWork(s,r.t)&&has(s,/raiz|sqrt|√/,/xbar|media/),'Escribí (xbar−mu0)/(s/√n), sustituí todos los datos y verificá que la expresión numérica dé tu resultado.',false,'numérico'),
          criterion('probabilidad','gl, cola y p expresado como probabilidad',4,s=>numberIn(s,r.df)&&numberIn(s,r.p,.0002)&&probability(s,r.df,r.t,tail)&&has(s,/gl|libertad/,new RegExp(ts.word),/h0/),'p no es P(H0): escribí la probabilidad de T, su gl y la cola bajo H0.',true),
          criterion('decision','Comparación y conclusión en contexto',4,s=>numberIn(s,alpha)&&comparison(s,r.p,alpha)&&decision(s,reject)&&evidence(s,reject)&&context(s,[variable]),'Compará con alfa y concluí sobre la media de la variable, sin dar H0 por cierta.',true,'redacción') ]},
      {id:'c',prompt:'c) Indicá el error posible según tu decisión y explicalo en el problema.',requiresWork:true,
        model:reject?`El error posible es tipo I: concluir que la media de ${variable} es ${target} que ${fmt(mu0)} ${unit} cuando en realidad H0 es verdadera y no ocurre ese cambio.`:`El error posible es tipo II: no detectar que la media de ${variable} es ${target} que ${fmt(mu0)} ${unit} cuando en realidad ese cambio existe.`,criteria:[
          criterion('error','Tipo de error y traducción al problema',4,s=>has(s,reject?/tipo\s*(?:i\b|1\b|uno\b)/:/tipo\s*(?:ii\b|2\b|dos\b)/,/en realidad|cuando|si realmente/)&&context(s,[variable]),'Rechazo → posible tipo I; no rechazo → posible tipo II. Explicalo con la variable.',true,'redacción') ]},
    ]};
}
// Importación separada para que todas las probabilidades de distractores también se calculen.
import { studentP, normalCDF } from '../../lib/statistics';
const studentAlternative=(t:number,df:number,tail:Tail)=>studentP(t,df,tail);

function interval(id:string,variable:string,lo:number,hi:number,alpha:number,riskDown:boolean,original=false):RecoveryTask {
  const phat=(lo+hi)/2, em=(hi-lo)/2;
  return {id,skill:'intervalos',title:'Confianza y precisión sin invertir las flechas',original,
    story:`Un intervalo simétrico para la proporción poblacional de ${variable} es [${fmt(lo)}; ${fmt(hi)}]. ${original?'La confianza numérica no está informada.':`Para este ejercicio usá confianza ${fmt((1-alpha)*100)}%.`} Se propone ${riskDown?'disminuir':'aumentar'} alfa, manteniendo n y el método de construcción. Evaluá si eso aumenta la precisión.`,warning:original?'El PDF no informa alfa ni confianza numérica para este intervalo. Los límites por sí solos no permiten reconstruirlos.':undefined,parts:[
      {id:'a',prompt:'a) Calculá phat, EM y amplitud con fórmulas, e interpretá qué parámetro estima el intervalo.',requiresWork:true,
        model:`phat = (${fmt(lo)}+${fmt(hi)})/2 = ${fmt(phat)}. EM = (${fmt(hi)}−${fmt(lo)})/2 = ${fmt(em)}. Amplitud = ${fmt(hi)}−${fmt(lo)} = ${fmt(2*em)}. El intervalo estima la proporción poblacional de ${variable}; no una proporción de individuos dentro de límites numéricos.`,criteria:[
          criterion('centro','Punto medio y fórmula',3,s=>calc(s,lo,hi,phat)&&has(s,/phat|p con|estimador/),'phat=(LI+LS)/2 para este intervalo simétrico.',false,'numérico'),
          criterion('margen','Margen positivo y amplitud',3,s=>calc(s,em,2*em)&&has(s,/em|margen/,/amplitud/)&&!has(s,/phat\s*-\s*(?:ls|limite superior)/),'EM=(LS−LI)/2, siempre positivo; amplitud=2·EM.',false,'numérico'),
          criterion('parametro','Interpretación poblacional contextual',3,s=>has(s,/proporcion poblacional/)&&context(s,[variable]),'El intervalo estima p poblacional, no el porcentaje de una muestra entre números.',false,'redacción') ]},
      {id:'b',prompt:'b) Respondé V/F a «la propuesta aumenta la precisión» y justificá toda la cadena alfa → confianza → valor crítico → EM/amplitud → precisión.',requiresWork:true,
        model:`${riskDown?'Falso':'Verdadero'}. Confianza = 1−alfa${original?' (su valor numérico no está informado).':` = ${fmt(1-alpha)}; alfa=${fmt(alpha)}.`} Con n fijo, si alfa ${riskDown?'disminuye':'aumenta'}, la confianza ${riskDown?'aumenta':'disminuye'}; el valor crítico ${riskDown?'aumenta':'disminuye'}; EM y amplitud ${riskDown?'aumentan':'disminuyen'} y la precisión ${riskDown?'disminuye':'aumenta'}. Para aumentar precisión sin bajar confianza hay que aumentar n.`,criteria:[
          criterion('riesgo','V/F correcto, alfa y confianza',3,s=>has(s,riskDown?/falso/:/verdadero/,/confianza/,/1\s*[-−]\s*(?:alfa|alpha)/)&&(original||calc(s,alpha,1-alpha)),'Usá confianza=1−alfa y respondé V/F sobre la propuesta.',true),
          criterion('cadena','Cadena causal de ancho y precisión, con n fijo',6,s=>has(s,/n fijo|n constante|manteniendo n/,/valor critico/,/em|margen/,/amplitud/,/precision/)&&has(s,new RegExp(`confianza.{0,25}${riskDown?'aumenta|confianza.{0,25}sube':'disminuye|confianza.{0,25}baja'}`))&&has(s,new RegExp(`precision.{0,25}${riskDown?'disminuye|precision.{0,25}baja':'aumenta|precision.{0,25}sube'}`)),'Con alfa menor: confianza mayor, crítico mayor, EM mayor, precisión menor.',true) ]},
    ]};
}

export const ORIGINAL_TASKS:RecoveryTask[]=[
  regression('original-regresion','Se analiza un modelo de entrenamiento.','volumen de datos','tiempo de entrenamiento','miles de registros','minutos',2.3507,5.1809,.9577,[7,20],true),
  groups({id:'original-dos',story:'Se compara el error de medición de dos grupos distintos de sensores, con calibración automatizada o tradicional. Se supone normalidad. Se busca menor error con el método automatizado. No se informan salidas de contraste.',dependent:'error de medición',factor:'método de calibración',levels:['automatizado','tradicional'],tail:'left',original:true}),
  chi('original-chi','frecuencia de publicación en redes sociales','tipo habitual de interacción con publicaciones ajenas',4,5,.07,.05,true),
  one('original-una','consumo de memoria RAM','GB',10,5.9,1.68,6.7,'left',.05,true),
  interval('original-ic','módulos sin errores críticos',.82,.88,.05,true,true),
];

/** «Qué prueba usarías»: tres situaciones cortas por consigna, como el punto 4 del recu del 16/11. */
type Kind='prop2'|'prop1'|'paired'|'indep2'|'one'|'gof'|'indep';
interface Case { kind:Kind; story:string; ask:string; model:string; gl?:number; h1?:'<'|'>'|'!='; alt?:RegExp }
const NAME:Record<Kind,[RegExp[],string]>={
  prop2:[[/(diferencia de|dos) proporciones/],'Z de diferencia de proporciones.'],
  prop1:[[/(una|la) proporcion/,/\bz\b/],'Z para una proporción.'],
  paired:[[/aparead/],'t para muestras apareadas.'],
  indep2:[[/(muestras|grupos) independientes/,/student|welch/],'Levene y después t de Student o Welch para muestras independientes.'],
  one:[[/una (sola )?(media|poblacion)/,/\bt\b|student/],'t para una media.'],
  gof:[[/bondad de ajuste/],'χ² de bondad de ajuste.'],
  indep:[[/independencia/,/chi|χ|ji/],'χ² de independencia.'],
};
const WHY:Record<Kind,[RegExp[],string]>={
  prop2:[[/proporci|porcentaj/,/distint|independient/],'Decí que comparás porcentajes (proporciones) de dos grupos distintos.'],
  prop1:[[/proporci|porcentaj/,/referencia|p0|valor/],'Decí que es un porcentaje de un solo grupo contra un valor de referencia.'],
  paired:[[/mism/],'Decí que son las mismas unidades medidas dos veces: eso define apareadas, no la normalidad.'],
  indep2:[[/distint|independient/,/levene|varianza/],'Decí que son unidades distintas y que primero va Levene para elegir Student o Welch.'],
  one:[[/media/,/referencia|mu0|valor/],'Decí que es la media de un solo grupo contra un valor de referencia.'],
  gof:[[/una (sola )?variable/,/esperad|teoric|patron|referencia|uniforme/],'Decí que es una sola variable categórica comparada con una distribución esperada.'],
  indep:[[/dos variables/,/categ|cualitativ/],'Decí que son dos variables categóricas cruzadas en una tabla.'],
};
const H1:Record<'<'|'>'|'!=',RegExp>={'<':/h\s*1\s*:?[^;\n]{0,60}?</,'>':/h\s*1\s*:?[^;\n]{0,60}?>/,'!=':/h\s*1\s*:?[^;\n]{0,60}?!=/};
const hyp=(op:'<'|'>'|'!=')=>(s:string)=>has(s,/h\s*0/,H1[op]);
function choose(id:string,cases:[Case,Case,Case]):RecoveryTask {
  const weights=[[4,3,3],[4,3,2],[4,3,2]];
  return {id,skill:'elegir',title:'Elegir la prueba en tres situaciones',story:'Para cada situación nombrá la prueba exacta, justificá con el tipo de variable y el diseño de las muestras, y completá lo que pide el inciso. No hace falta calcular el estadístico.',parts:cases.map((c,i)=>{
    const [w1,w2,w3]=weights[i], letter=String.fromCharCode(97+i);
    const last=c.gl!==undefined
      ?criterion('dato','Grados de libertad',w3,s=>has(s,/gl|grados de libertad/)&&numberIn(s,c.gl!),`Escribí la fórmula de los gl y su valor: ${c.gl}.`,false,'numérico')
      :criterion('dato','H0 y H1 con la dirección correcta',w3,s=>hyp(c.h1!)(s)||!!c.alt&&has(s,/h\s*0/,c.alt),`Escribí H0 y H1; la H1 de esta situación lleva «${c.h1==='!='?'≠':c.h1}».`);
    return {id:letter,prompt:`${letter}) ${c.story} ${c.ask}`,requiresWork:true,model:c.model,criteria:[
      criterion('prueba','Nombre exacto de la prueba',w1,s=>has(s,...NAME[c.kind][0]),`La prueba es: ${NAME[c.kind][1]}`,true),
      criterion('porque','Justificación por variable y diseño',w2,s=>has(s,...WHY[c.kind][0]),WHY[c.kind][1]),
      last,
    ]};
  })};
}
const glAsk='Indicá los grados de libertad con su fórmula.', hAsk='Escribí H0 y H1.';
const CHOOSE_TASKS:RecoveryTask[]=[
  choose('elegir-1',[
    {kind:'prop2',story:'Se toman 200 piezas de la línea A y 180 de la línea B, que son líneas distintas, y se registra el porcentaje de piezas defectuosas. Se quiere probar que la línea A tiene un porcentaje mayor.',ask:hAsk,h1:'>',model:'Z de diferencia de proporciones, porque comparo el porcentaje (proporción) de defectuosas de dos grupos distintos e independientes. H0: pA ≤ pB · H1: pA > pB, con pA y pB las proporciones poblacionales de defectuosas.'},
    {kind:'paired',story:'A los mismos 12 operarios se les cuentan los errores antes y después de una capacitación. Las diferencias son normales.',ask:glAsk,gl:11,model:'t para muestras apareadas, porque son los mismos operarios medidos dos veces; trabajo con d = después − antes. gl = n − 1 = 12 − 1 = 11.'},
    {kind:'gof',story:'Se clasifican 300 fallas en 4 tipos y se quiere ver si siguen los porcentajes que informa el fabricante.',ask:glAsk,gl:3,model:'χ² de bondad de ajuste, porque hay una sola variable categórica (tipo de falla) que se compara con una distribución esperada (la del fabricante). gl = k − 1 = 4 − 1 = 3.'},
  ]),
  choose('elegir-2',[
    {kind:'indep',story:'Se cruzan el turno de trabajo (mañana, tarde, noche) y el tipo de error (4 categorías) en una tabla.',ask:glAsk,gl:6,model:'χ² de independencia, porque son dos variables categóricas (turno y tipo de error) cruzadas en una tabla de contingencia. gl = (f − 1)(c − 1) = (3 − 1)(4 − 1) = 6.'},
    {kind:'one',story:'Se mide la duración de 15 baterías y se quiere probar que la media supera las 10 horas que promete el fabricante.',ask:glAsk,gl:14,model:'t para una media, porque es la media de una sola población contra un valor de referencia (μ0 = 10 h) y σ es desconocido. gl = n − 1 = 15 − 1 = 14.'},
    {kind:'prop2',story:'Dos campañas se envían a clientes distintos y se registra el porcentaje que compra en cada una. Se quiere saber si hay diferencia.',ask:hAsk,h1:'!=',model:'Z de diferencia de proporciones, porque comparo el porcentaje (proporción) que compra en dos grupos distintos de clientes. H0: p1 = p2 · H1: p1 ≠ p2.'},
  ]),
  choose('elegir-3',[
    {kind:'indep2',story:'Se mide el tiempo de respuesta de 10 servidores con el sistema A y de otros 12 servidores distintos con el sistema B. Se supone normalidad.',ask:'Indicá los grados de libertad si las varianzas resultan iguales.',gl:20,model:'Primero Levene (H0: σ²A = σ²B) y después t de Student o Welch para muestras independientes, porque son servidores distintos. Si Levene no rechaza, Student con gl = n1 + n2 − 2 = 10 + 12 − 2 = 20; si rechaza, Welch.'},
    {kind:'gof',story:'Se cuentan los reclamos de cada día hábil (5 categorías) y se quiere ver si se reparten de forma uniforme.',ask:glAsk,gl:4,model:'χ² de bondad de ajuste, porque hay una sola variable categórica (día del reclamo) que se compara con una distribución esperada uniforme. gl = k − 1 = 5 − 1 = 4.'},
    {kind:'paired',story:'Las mismas 9 notebooks arrancan una vez con cada sistema operativo y se mide el tiempo de arranque. Las diferencias son normales.',ask:glAsk,gl:8,model:'t para muestras apareadas, porque son las mismas notebooks medidas con los dos sistemas; uso d = A − B. gl = n − 1 = 9 − 1 = 8.'},
  ]),
  choose('elegir-4',[
    {kind:'prop1',story:'En 250 envíos se registra el porcentaje entregado a tiempo y se quiere probar que es menor que el 90 % prometido.',ask:hAsk,h1:'<',model:'Z para una proporción, porque es el porcentaje (proporción) de un solo grupo contra un valor de referencia p0 = 0,90. H0: p ≥ 0,90 · H1: p < 0,90.'},
    {kind:'indep',story:'Se cruzan el nivel de estudios (4 categorías) y si usa o no la aplicación del banco.',ask:glAsk,gl:3,model:'χ² de independencia, porque son dos variables categóricas (nivel de estudios y uso de la aplicación) cruzadas en una tabla. gl = (f − 1)(c − 1) = (4 − 1)(2 − 1) = 3.'},
    {kind:'indep2',story:'Se compara el consumo de 8 motores con el control nuevo y de otros 8 motores distintos con el control habitual. Se supone normalidad.',ask:'Indicá los grados de libertad si las varianzas resultan iguales.',gl:14,model:'Primero Levene (H0: σ²N = σ²H) y después t de Student o Welch para muestras independientes, porque son motores distintos. Si Levene no rechaza, Student con gl = n1 + n2 − 2 = 8 + 8 − 2 = 14; si rechaza, Welch.'},
  ]),
];


/* ───────────── Formato del recu del 16/11: IC por límites, regresión por opciones, α/β/potencia ───────────── */
const r4=(x:number)=>Number(x.toFixed(4));
/** Valores asignados directamente a una etiqueta («EM = 0,08»), sin contar los que siguen operando («EM = 0,08/2»). */
const assigned=(s:string,label:string)=>[...normalize(s).matchAll(new RegExp(`(?<![-+*/·]\\s*)(?:${label})\\s*=\\s*(-?\\d*\\.?\\d+)(?!\\d|\\.\\d|\\s*[-+/*×·])`,'g'))].map(m=>Number(m[1]));
const near=(s:string,anchor:RegExp,value:number,len=260)=>{const t=normalize(s),m=anchor.exec(t);return !!m&&numberIn(t.slice(m.index,m.index+len),value,.0011);};
/** Números de opción sueltos (1 a 7), en el orden escrito. No cuenta decimales, porcentajes ni subíndices como h1. */
const options=(s:string)=>[...normalize(s).matchAll(/(?<![\w-]|\d\.)([1-7])(?![\w%]|\.\d)/g)].map(m=>Number(m[1]));

type IcChange='n-down'|'n-up'|'conf-up'|'conf-down';
function icRecu(id:string,story:string,amp:number,known:'ls'|'li',value:number,change:IcChange,original=false):RecoveryTask {
  const em=r4(amp/2), phat=r4(known==='ls'?value-em:value+em), other=r4(known==='ls'?phat-em:phat+em);
  const bigger=change==='n-down'||change==='conf-up', word=bigger?'mayor':'menor', byN=change.startsWith('n');
  const otherName=known==='ls'?'LI':'LS', otherLong=known==='ls'?'límite inferior':'límite superior';
  const changeText={'n-down':'se mantiene el nivel de confianza y se disminuye el tamaño de la muestra','n-up':'se mantiene el nivel de confianza y se aumenta el tamaño de la muestra','conf-up':'se mantiene el tamaño de la muestra y se aumenta el nivel de confianza','conf-down':'se mantiene el tamaño de la muestra y se disminuye el nivel de confianza'}[change];
  const [lo,hi]=known==='ls'?[other,value]:[value,other];
  const coherent=(s:string)=>assigned(s,'\\bem\\b|error muestral').every(v=>Math.abs(v-em)<.0011);
  return {id,skill:'ic-recu',title:'IC: amplitud, límites y error muestral',original,story:`${story} Todo lo que escribas debe ser coherente y tienen que figurar todos los cálculos: si no, el ítem vale 0.`,parts:[
    {id:'a',prompt:`a) Si ${known==='ls'?'LS':'LI'} = ${fmt(value)}, ¿cuánto vale el valor muestral p̂ y cuánto el ${otherLong}? Mostrá cada cálculo.`,requiresWork:true,gate:coherent,
      model:`A = 2·EM → EM = A/2 = ${fmt(amp)}/2 = ${fmt(em)}. Valor muestral: p̂ = ${known==='ls'?`LS − EM = ${fmt(value)} − ${fmt(em)}`:`LI + EM = ${fmt(value)} + ${fmt(em)}`} = ${fmt(phat)}. ${otherName} = ${known==='ls'?`p̂ − EM = ${fmt(phat)} − ${fmt(em)}`:`p̂ + EM = ${fmt(phat)} + ${fmt(em)}`} = ${fmt(other)}. IC = [${fmt(lo)}; ${fmt(hi)}].`,criteria:[
        criterion('em','EM = A/2 con el cálculo escrito',4,s=>calc(s,amp,em)&&has(s,/\bem\b|error muestral/,/\/\s*2\b|2\s*[*·x]?\s*em|mitad/),`La amplitud es el doble del error muestral: EM = A/2 = ${fmt(amp)}/2 = ${fmt(em)}. Si escribís EM = ${fmt(amp)}, todo el inciso vale 0.`,true,'numérico'),
        criterion('centro','Valor muestral desde el límite dado',5,s=>calc(s,value,em,phat)&&has(s,/phat|valor muestral|proporcion muestral|estimador/),`p̂ está en el centro: p̂ = ${known==='ls'?'LS − EM':'LI + EM'} = ${fmt(phat)}, con la cuenta escrita.`,true,'numérico'),
        criterion('otro',`${otherName} calculado desde p̂`,5,s=>calc(s,phat,em,other)&&has(s,known==='ls'?/\bli\b|limite inferior/:/\bls\b|limite superior/),`${otherName} = ${known==='ls'?'p̂ − EM':'p̂ + EM'} = ${fmt(other)}, con la cuenta escrita.`,false,'numérico') ]},
    {id:'b',prompt:`b) Si ${changeText}, ¿el error muestral es mayor o menor a ${fmt(em)}? Justificá con la fórmula del EM.`,requiresWork:true,
      model:`El error muestral es ${word} a ${fmt(em)}. EM = z·√(p̂·(1−p̂)/n). ${byN?`Con la misma confianza, z queda fijo; si n ${change==='n-down'?'disminuye':'aumenta'}, √(p̂(1−p̂)/n) ${bigger?'aumenta':'disminuye'}`:`Con el mismo n, si la confianza ${change==='conf-up'?'aumenta':'disminuye'}, el valor crítico z ${bigger?'aumenta':'disminuye'}`}, por eso el error muestral ${bigger?'aumenta':'disminuye'}.`,criteria:[
        criterion('sentido',`«${word}» que el EM actual`,3,s=>has(s,new RegExp(`(?:\\bem\\b|error muestral|error)[^.;]{0,40}\\b${word}`))&&numberIn(s,em),`Con este cambio el error muestral es ${word} a ${fmt(em)}.`,true),
        criterion('formula','Justificación con la fórmula del EM',3,s=>has(s,/raiz|sqrt|√/,/\bz\b|valor critico/,byN?/\bn\b|tamano/:/confianza/),byN?'Escribí EM = z·√(p̂(1−p̂)/n): con z fijo, el EM depende de n.':'Escribí EM = z·√(p̂(1−p̂)/n): con n fijo, el EM depende del valor crítico z, que sube con la confianza.') ]},
  ]};
}

function regRecu(id:string,intro:string,x:string,y:string,a:number,b:number,r2:number,intercept:3|4,why:string,original=false):RecoveryTask {
  const rv=r4(Math.sign(b)*Math.sqrt(r2)), abs=Math.abs(rv), cr=b<0?2:4, ca=abs>=.8?(b>0?5:6):7;
  const assoc=ca===5?'intensa asociación lineal positiva':ca===6?'intensa asociación lineal inversa':'moderada asociación lineal';
  const pick=(n:number[])=>(s:string)=>{const o=options(s);return n.every((v,i)=>o[i]===v);};
  const at=(i:number,v:number)=>(s:string)=>options(s)[i]===v;
  return {id,skill:'reg-recu',title:'Regresión: completar con el número de opción',original,
    story:`${intro} X: ${x}. Y: ${y}. Recta estimada: ŷ = ${fmt(a)} ${b<0?'−':'+'} ${fmt(Math.abs(b))}x; coeficiente de determinación R² = ${fmt(r2)}. Completá SOLO con el número de la opción correspondiente; en a) mostrá además el cálculo de r. Todo debe ser coherente.`,parts:[
      {id:'a',prompt:`a) Como r = …… entonces la asociación lineal es …… · Opciones: 1) ${fmt(b)}  2) ${fmt(-Math.sqrt(r2))}  3) ${fmt(r2*r2)}  4) ${fmt(Math.sqrt(r2))} · 5) intensa asociación lineal positiva  6) intensa asociación lineal inversa  7) moderada asociación lineal`,
        model:`${cr} y ${ca}. r = ${b<0?'−':''}√R² = ${b<0?'−':''}√${fmt(r2)} = ${fmt(rv)}: el signo de r es el de la pendiente (${fmt(b)}), así que es una ${assoc}.`,criteria:[
          criterion('r','Opción de r con el signo de la pendiente',4,at(0,cr),`r = ${b<0?'−':'+'}√R²: lleva el signo de la pendiente. Era la opción ${cr}.`,true),
          criterion('asoc','Opción del tipo de asociación',4,at(1,ca),`|r| = ${fmt(abs)} → ${assoc}: opción ${ca}. Poné los números en el orden de los huecos.`),
          criterion('calc','Cálculo de r desde R²',3,s=>has(s,/raiz|sqrt|√/)&&numberIn(s,r2)&&numberIn(s,rv,.0006),`Escribí r = ${b<0?'−':''}√${fmt(r2)} = ${fmt(rv)}.`,false,'numérico') ]},
      {id:'b',prompt:'b) El valor del intercepto es …… y en esta situación …… · Opciones: 1) '+fmt(a)+'  2) '+fmt(b)+'  3) no tiene sentido  4) no es un valor confiable',
        model:`1 y ${intercept}. El intercepto es a = ${fmt(a)} (la constante, no la pendiente). ${why}`,criteria:[
          criterion('a','Opción del intercepto (la constante)',3,at(0,1),'El intercepto es la constante de la recta: opción 1. La pendiente es el coeficiente de x.',true),
          criterion('sentido','Sentido o confiabilidad en el contexto',4,at(1,intercept),intercept===3?'Con x = 0 la situación es absurda en el contexto: no tiene sentido (opción 3).':'x = 0 es posible pero queda fuera del rango observado: es extrapolación, no es confiable (opción 4).') ]},
      {id:'c',prompt:`c) El ……% de las variaciones en …… se explican por las variaciones en …… · Opciones: 1) ${fmt(r2*100,2)}  2) ${fmt(Math.abs(b)*100,2)}  3) ${fmt(abs*100,2)}  4) ${fmt(r2*r2*100,2)} · 5) ${y}  6) ${x}`,
        model:`1, 5 y 6. El ${fmt(r2*100,2)} % de las variaciones en ${y} se explica por las variaciones en ${x}.`,criteria:[
          criterion('pct','R² × 100 como porcentaje',3,at(0,1),`El porcentaje es R² × 100 = ${fmt(r2*100,2)} %: opción 1. No es r ni la pendiente.`,false,'numérico'),
          criterion('y','Lo explicado es Y',2,at(1,5),`Lo que varía y se explica es Y (${y}): opción 5 en el segundo hueco.`,true),
          criterion('x','Lo que explica es X',2,s=>pick([1,5,6])(s)||at(2,6)(s),`Lo que explica es X (${x}): opción 6 en el tercer hueco.`) ]},
    ]};
}

interface Ab { id:string; intro:string; action:string; variable:string; unit:string; mu0:number; tail:'left'|'right'; muAlt:number; alpha:number; beta:number; n:number; t:number; err:number; original?:boolean }
function abRecu(d:Ab):RecoveryTask {
  const df=d.n-1, left=d.tail==='left', h0=left?'>=':'<=', h1=left?'<':'>', sym0=left?'≥':'≤';
  const p=r4(studentP(d.t,df,d.tail)), alpha=d.err/100, reject=p<=alpha, act=normalize(d.action.split(' ')[0]);
  const pz=normalCDF(d.t), pt=studentP(d.t,df,'left'), f3=(v:number)=>fmt(v,3);
  const neg=new RegExp(`no\\s+(?:se\\s+)?(?:le\\s+)?(?:aconseja|aconsejo|recomienda|recomiendo|conviene|debe|deberia)?\\s*${act}`);
  return {id:d.id,skill:'ab-recu',title:'α, β, potencia y consejo con una t',original:d.original,
    story:`${d.intro} Se decide ${d.action} si la media de ${d.variable} es ${left?'inferior':'superior'} a ${fmt(d.mu0)} ${d.unit}. Se fija en ${fmt(d.alpha)} la probabilidad de ${d.action} cuando la media es ${left?'de al menos':'de a lo sumo'} ${fmt(d.mu0)} ${d.unit}, y en ${fmt(d.beta)} la probabilidad de no ${d.action} cuando la media es de ${fmt(d.muAlt)} ${d.unit}. Se supone distribución normal; n = ${d.n} y σ desconocido. El valor muestral del estadístico es ${fmt(d.t)}. Trabajá con una probabilidad de error del ${d.err} % y justificá qué probabilidad de la tabla elegís.`,
    table:{head:['Probabilidad dada','Valor'],rows:[[`P(z < ${fmt(d.t)})`,f3(pz)],[`P(z > ${fmt(d.t)})`,f3(1-pz)],[`P(t < ${fmt(d.t)}) · gl = ${df}`,f3(pt)],[`P(t > ${fmt(d.t)}) · gl = ${df}`,f3(1-pt)]]},parts:[
    {id:'a',prompt:'a) Planteá H0 y H1 (una sola μ), indicá α y β, y escribí la potencia de la prueba en términos del problema.',requiresWork:true,
      model:`μ: media poblacional de ${d.variable} (${d.unit}). H0: μ ${sym0} ${fmt(d.mu0)} · H1: μ ${h1} ${fmt(d.mu0)}. α = ${fmt(d.alpha)}: probabilidad de ${d.action} cuando μ ${sym0} ${fmt(d.mu0)} (error tipo I). β = ${fmt(d.beta)}: probabilidad de no ${d.action} cuando μ = ${fmt(d.muAlt)} (error tipo II). Potencia = 1 − β = 1 − ${fmt(d.beta)} = ${fmt(1-d.beta)}: probabilidad de ${d.action} cuando la media de ${d.variable} es ${fmt(d.muAlt)} ${d.unit}.`,criteria:[
        criterion('hip','H0 y H1 con una sola μ y el valor de referencia',5,s=>populationHyp(s,'h0',h0,d.mu0)&&populationHyp(s,'h1',`${h1}(?![=])`,d.mu0)&&!has(s,/\bmu\s*_?1\b|\bu\s*_?[01]\b/),`Es una sola población: H0: μ ${sym0} ${fmt(d.mu0)} · H1: μ ${h1} ${fmt(d.mu0)}. Nada de μ1 y μ0.`,true),
        criterion('alfa','α con su significado en el problema',4,s=>near(s,/alfa/,d.alpha,140)&&has(s,new RegExp(act)),`α = ${fmt(d.alpha)} es la probabilidad de ${d.action} cuando no corresponde (H0 verdadera).`),
        criterion('beta','β con el valor de μ que corresponde',4,s=>near(s,/beta/,d.beta,140)&&numberIn(s,d.muAlt),`β = ${fmt(d.beta)} es la probabilidad de no ${d.action} cuando μ = ${fmt(d.muAlt)}.`),
        criterion('potencia','Potencia = 1 − β, traducida con μ = '+fmt(d.muAlt),5,s=>has(s,/potencia/,/1\s*-\s*beta/)&&near(s,/potencia/,1-d.beta)&&near(s,/potencia/,d.muAlt),`Potencia = 1 − β = ${fmt(1-d.beta)}: probabilidad de ${d.action} cuando μ = ${fmt(d.muAlt)} (el valor puntual, no «${left?'menor':'mayor'} a ${fmt(d.mu0)}»).`,true,'redacción') ]},
    {id:'b',prompt:`b) Con el valor muestral ${fmt(d.t)} y una probabilidad de error del ${d.err} %, ¿qué le aconsejás? Justificá la probabilidad elegida.`,requiresWork:true,
      model:`Población normal, n = ${d.n} y σ desconocido → t de Student con gl = n − 1 = ${df} (por eso no uso z). H1 es «${h1}»: cola ${left?'izquierda':'derecha'}. p = P(t ${h1} ${fmt(d.t)}) = ${f3(p)}. Como p = ${f3(p)} ${reject?'≤':'>'} α = ${fmt(alpha)}, ${reject?'rechazo':'no rechazo'} H0: ${reject?'hay':'no hay'} evidencia suficiente de que la media de ${d.variable} sea ${left?'inferior':'superior'} a ${fmt(d.mu0)} ${d.unit}. Le aconsejo ${reject?'':'no '}${d.action}.`,criteria:[
        criterion('dist','t (no z), gl y cola justificados',3,s=>has(s,/\bt\b|student/,/desconoc|sigma/,/gl|libertad/)&&numberIn(s,df),`σ desconocido y población normal → t con gl = ${df}; la cola la da H1.`),
        criterion('p','p, comparación con α y decisión',3,s=>numberIn(s,p,.0011)&&comparison(s,p,alpha)&&decision(s,reject),`p = P(t ${h1} ${fmt(d.t)}) = ${f3(p)} ${reject?'≤':'>'} ${fmt(alpha)} → ${reject?'rechazo':'no rechazo'} H0.`,true,'numérico'),
        criterion('consejo','Consejo concreto a la empresa',3,s=>reject?has(s,/aconsej|recomiend|recomend|conviene|debe/,new RegExp(act))&&!neg.test(normalize(s)):neg.test(normalize(s)),`Terminá con el consejo: ${reject?'':'no '}${d.action}.`,true,'redacción') ]},
  ]};
}

const RECU_CHOOSE:RecoveryTask={...choose('original-recu-elegir',[
  {kind:'prop2',story:'Una empresa toma 50 empleados de Informática y 50 de otras áreas y registra cuántos recibieron capacitación en prevención de ciberataques. Quiere saber si el porcentaje capacitado es mayor en Informática. El mínimo nivel de significación es 0,05 y se concluye con un nivel de significación del 3 %.',ask:'Escribí H0 y H1, la distribución y la conclusión.',h1:'>',model:'Z de diferencia de proporciones (distribución normal), porque comparo el porcentaje (proporción) de capacitados de dos grupos distintos e independientes. H0: pI ≤ pO · H1: pI > pO. El mínimo nivel de significación es el valor p = 0,05 > α = 0,03: no rechazo H0. Con un 3 % de significación no hay evidencia suficiente para concluir que el porcentaje de capacitados sea mayor en Informática.'},
  {kind:'paired',story:'Se miden los mismos 10 servidores con la configuración de firewall habitual y con la nueva, con tráfico equivalente. Se quiere saber si el tiempo de respuesta es menor con la nueva. Se supone normalidad.',ask:'Nombrá la prueba, la variable, el factor con sus niveles y escribí H0 y H1.',h1:'<',alt:/h\s*1\s*:?\s*mu_?d\s*>\s*0/,model:'t para muestras apareadas, porque son los mismos 10 servidores medidos con las dos configuraciones. Variable: tiempo de respuesta (ms), dependiente de la configuración del firewall, con niveles habitual y nueva. H0: μN ≥ μH · H1: μN < μH (con D = habitual − nueva: H1: μD > 0).'},
  {kind:'gof',story:'Una app agrupa las calificaciones en 4 categorías (mala, regular, buena, excelente) y toma 50 usuarios para ver si cambiaron respecto del patrón histórico.',ask:glAsk,gl:3,model:'χ² de bondad de ajuste, porque hay una sola variable categórica (calificación) comparada con una distribución esperada (el patrón histórico). Distribución χ² con gl = k − 1 = 4 − 1 = 3.'},
]),original:true,title:'Elegir la prueba (tu punto 4 del recu)'};

/** Las cuatro consignas del recu del 16/11, reconstruidas con redacción propia, en el orden y con los pesos del examen (20 + 25 + 27 + 28). */
export const RECU_ORIGINAL_TASKS:RecoveryTask[]=[
  icRecu('original-recu-ic','Una empresa de software estimó con un intervalo de confianza el porcentaje de usuarios que activan la autenticación en dos factores. Tomó una muestra aleatoria de 420 usuarios y, con un 96 % de confianza, obtuvo un intervalo de amplitud 0,08.',.08,'ls',.41,'n-down',true),
  regRecu('original-recu-reg','Una empresa de ciberseguridad observó durante 10 jornadas entre 3 y 7 procesos de análisis simultáneos y midió el tiempo de detección de amenazas, en segundos.','la cantidad de procesos de análisis que se ejecutan simultáneamente','el tiempo de detección de amenazas',13.45,-.78,.82,3,'Con cero procesos de análisis no hay detección posible: en esta situación no tiene sentido (además, x = 0 queda fuera del rango observado).',true),
  abRecu({id:'original-recu-ab',intro:'Una empresa prueba un sistema de copias de seguridad en la nube en 7 equipos y mide el tiempo de recuperación de los datos ante una falla simulada.',action:'implementar el sistema',variable:'el tiempo de recuperación',unit:'segundos',mu0:45,tail:'left',muAlt:40,alpha:.03,beta:.05,n:7,t:-1.824,err:4,original:true}),
  RECU_CHOOSE,
];

const RECU_VARIANTS:RecoveryTask[]=[
  icRecu('icr-1','Se estimó con un intervalo de confianza la proporción de usuarios que usan el modo oscuro de una app. Con una muestra aleatoria de 500 usuarios y un 95 % de confianza, el intervalo tiene amplitud 0,06.',.06,'li',.52,'n-up'),
  icRecu('icr-2','Se estimó con un intervalo de confianza la proporción de equipos de una red con el antivirus actualizado. Con 300 equipos y un 90 % de confianza, el intervalo tiene amplitud 0,10.',.1,'ls',.78,'conf-up'),
  icRecu('icr-3','Se estimó con un intervalo de confianza la proporción de tickets de soporte resueltos en el día. Con 600 tickets y un 98 % de confianza, el intervalo tiene amplitud 0,07.',.07,'li',.4,'conf-down'),
  icRecu('icr-4','Se estimó con un intervalo de confianza la proporción de compras de una tienda online hechas desde el celular. Con 350 compras y un 95 % de confianza, el intervalo tiene amplitud 0,12.',.12,'ls',.66,'n-down'),
  regRecu('regr-1','Se registró durante 12 días el consumo de ancho de banda de una oficina con entre 2 y 9 decenas de usuarios conectados.','la cantidad de usuarios conectados (decenas)','el consumo de ancho de banda (GB)',1.2,.85,.9025,4,'Con cero usuarios puede haber un consumo de fondo (actualizaciones), así que el valor es posible; pero x = 0 queda fuera del rango observado: es extrapolación y no es confiable.'),
  regRecu('regr-2','Se midió el tiempo de carga de 20 páginas web con entre 5 y 40 imágenes cada una.','la cantidad de imágenes de la página','el tiempo de carga (s)',.8,.12,.4225,4,'Una página sin imágenes puede existir y tardar algo en cargar, pero x = 0 queda fuera del rango observado: es extrapolación y no es confiable.'),
  regRecu('regr-3','Se registró la batería restante de un celular después de entre 1 y 10 horas de uso.','las horas de uso','el porcentaje de batería restante',98,-8.5,.9409,4,'A las cero horas de uso el celular puede tener batería, así que el valor es posible; pero x = 0 queda fuera del rango observado: no es confiable.'),
  regRecu('regr-4','Se midieron las solicitudes por segundo que atiende un clúster con entre 2 y 8 servidores activos.','la cantidad de servidores activos','las solicitudes atendidas por segundo',35,48,.81,3,'Con cero servidores activos no se puede atender ninguna solicitud: en esta situación no tiene sentido.'),
  abRecu({id:'abr-1',intro:'Un equipo de infraestructura prueba un servidor nuevo durante 10 jornadas y mide las solicitudes que atiende por segundo.',action:'adoptar el servidor',variable:'las solicitudes atendidas por segundo',unit:'solicitudes/s',mu0:120,tail:'right',muAlt:130,alpha:.05,beta:.1,n:10,t:2.1,err:5}),
  abRecu({id:'abr-2',intro:'Un área de datos prueba un algoritmo de compresión con 12 archivos y mide el tiempo de compresión.',action:'adoptar el algoritmo',variable:'el tiempo de compresión',unit:'segundos',mu0:30,tail:'left',muAlt:26,alpha:.02,beta:.08,n:12,t:-2.5,err:1}),
  abRecu({id:'abr-3',intro:'Un estudio prueba una versión nueva de una app en 9 celulares y mide el consumo de batería por hora.',action:'lanzar la versión',variable:'el consumo de batería por hora',unit:'mAh',mu0:200,tail:'left',muAlt:180,alpha:.04,beta:.1,n:9,t:-2.9,err:4}),
  abRecu({id:'abr-4',intro:'Una empresa prueba un software de gestión de energía en 8 equipos y mide el ahorro mensual por equipo.',action:'contratar el software',variable:'el ahorro mensual por equipo',unit:'USD',mu0:50,tail:'right',muAlt:60,alpha:.05,beta:.2,n:8,t:1.6,err:5}),
];

export const VARIANT_TASKS:RecoveryTask[]=[
  regression('reg-1','Se estudia un servicio de impresión.','cantidad de páginas','tiempo de impresión','cientos de páginas','segundos',8,3.4,.9,[2,12]),
  regression('reg-2','Se estudia el mantenimiento preventivo.','horas de mantenimiento','cantidad media de fallas','horas','fallas',25,-1.8,-.8,[1,8]),
  regression('reg-3','Se estudia un circuito a temperaturas cercanas a cero.','temperatura','consumo de energía','grados Celsius','kWh',12,2.1,.75,[-2,6]),
  regression('reg-4','Se estudia un sistema de comunicaciones.','cantidad de equipos','latencia','decenas de equipos','milisegundos',4,1.6,.6,[1,15]),
  groups({id:'dos-1',story:'Dos grupos distintos de motores reciben control nuevo o habitual. Se supone normalidad. Se investiga si el nuevo reduce el consumo.',dependent:'consumo eléctrico',factor:'tipo de control',levels:['nuevo','habitual'],tail:'left',a:{mean:18,sd:2,n:15},b:{mean:20,sd:2.2,n:15}}),
  groups({id:'dos-2',story:'Grupos distintos de trabajadores usan dos interfaces. Se supone normalidad y se busca mayor productividad con la interfaz nueva.',dependent:'productividad',factor:'interfaz',levels:['nueva','anterior'],tail:'right',a:{mean:52,sd:12,n:18},b:{mean:48,sd:4,n:14}}),
  groups({id:'dos-3',story:'Se mide la latencia de los mismos servidores antes y después de un ajuste. Las diferencias son normales. Se busca cualquier cambio medio. No se dan datos numéricos.',dependent:'latencia',factor:'momento de medición',levels:['después','antes'],tail:'two',paired:true}),
  groups({id:'dos-4',story:'Dos grupos distintos de impresoras usan insumo nuevo o estándar. Se busca menor desgaste con el nuevo. La muestra es pequeña y no hay resultados de normalidad ni de Levene.',dependent:'desgaste',factor:'tipo de insumo',levels:['nuevo','estándar'],tail:'left',unknownNormal:true}),
  chi('chi-1','turno de trabajo','tipo de incidencia',3,4,.02,.05),
  chi('chi-2','frecuencia de lectura','género literario preferido',4,3,.18,.05),
  chi('chi-3','nivel de capacitación','categoría de reclamo',2,5,.04,.01),
  chi('chi-4','modalidad de cursada','tipo de recurso consultado',3,3,.008,.04),
  one('una-1','tiempo de respuesta','ms',12,45,6,50,'left',.05),
  one('una-2','duración de baterías','horas',16,10.4,1.6,10,'right',.05),
  one('una-3','peso de paquetes','kg',9,5.8,.6,5,'two',.01),
  one('una-4','consumo de combustible','litros',20,8.2,1.1,8,'right',.1),
  interval('ic-1','entregas a tiempo',.7,.8,.05,true),
  interval('ic-2','usuarios satisfechos',.6,.72,.1,false),
  interval('ic-3','piezas sin defectos',.9,.96,.01,true),
  interval('ic-4','consultas resueltas',.45,.55,.05,false),
  ...CHOOSE_TASKS,
  ...RECU_VARIANTS,
];
export const ALL_RECOVERY_TASKS=[...ORIGINAL_TASKS,...RECU_ORIGINAL_TASKS,...VARIANT_TASKS];
export const TASK_BY_ID=new Map(ALL_RECOVERY_TASKS.map(t=>[t.id,t]));
/** Habilidades del entrenador, de la que más puntos costó a la que menos. `from` dice en qué examen se perdieron; `exam: false` queda fuera del simulacro de 100. */
export interface Skill { id:string; title:string; score:number; max:number; from:'parcial'|'recu'; original?:number; recuOriginal?:number; topic:string; tip:string; exam?:false }
export const SKILLS:Skill[]=[
  {id:'elegir',title:'Elegir la prueba',score:5,max:28,from:'recu',recuOriginal:3,topic:'p7',exam:false,tip:'Antes de nombrar la prueba preguntate tres cosas: ¿número, porcentaje o categorías? ¿Cuántos grupos? ¿Son las mismas unidades?'},
  {id:'ic-recu',title:'IC: amplitud y límites',score:0,max:20,from:'recu',recuOriginal:0,topic:'p6p',exam:false,tip:'Los números estaban bien, pero sin cuentas y con «EM = 0,08» escrito valió 0. Escribí EM = A/2, p̂ = LS − EM y LI = p̂ − EM, cada uno con su cuenta.'},
  {id:'reg-recu',title:'Regresión por opciones',score:15,max:25,from:'recu',recuOriginal:1,topic:'p9',exam:false,tip:'Si la consigna pide el número de opción, poné el número. R²: el % de variación de Y (lo que se predice) se explica por X.'},
  {id:'ab-recu',title:'α, β, potencia y consejo',score:20,max:27,from:'recu',recuOriginal:2,topic:'p6t',exam:false,tip:'Una sola μ en las hipótesis. La potencia se dice con el valor puntual de μ que da el enunciado.'},
  {id:'chi',title:'Chi² y conclusión',score:2,max:10,from:'parcial',original:2,topic:'p8i',tip:'Faltó una conclusión completa y los nombres exactos de las variables.'},
  {id:'intervalos',title:'Intervalos y precisión',score:8,max:18,from:'parcial',original:4,topic:'p6p',tip:'Con n fijo, dibujá las cinco flechas: alfa, confianza, crítico, amplitud y precisión.'},
  {id:'regresion',title:'Regresión y Jamovi',score:12,max:24,from:'parcial',original:0,topic:'p9',tip:'Leé primero Constante y predictor. Después poné nombre y unidad a cada coeficiente.'},
  {id:'una-media',title:'Una media y p-valor',score:12,max:24,from:'parcial',original:3,topic:'p6t',tip:'Separá mu, mu0 y xbar antes de escribir hipótesis. El p-valor requiere una probabilidad bajo H0.'},
  {id:'dos-medias',title:'Dos medias y diseño',score:14,max:24,from:'parcial',original:1,topic:'p7i',tip:'Primero quién fue medido, después VD, factor y niveles. Normalidad e independencia responden preguntas distintas.'},
];
/** Las cinco habilidades del 2º parcial, en el orden y con los pesos del examen (24 + 24 + 10 + 24 + 18). */
export const EXAM_SKILLS=['regresion','dos-medias','chi','una-media','intervalos'].map(id=>SKILLS.find(s=>s.id===id)!);
/** Las cuatro habilidades del recu del 16/11, en su orden y con sus pesos (20 + 25 + 27 + 28). */
export const RECU_SKILLS=['ic-recu','reg-recu','ab-recu','elegir'].map(id=>SKILLS.find(s=>s.id===id)!);
