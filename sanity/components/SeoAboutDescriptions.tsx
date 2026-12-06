import React from "react";

const listStyle: React.CSSProperties = {
    margin: "6px 0 0 0",
    paddingLeft: "16px",
    lineHeight: 1.5,
};

const itemStyle: React.CSSProperties = {
    marginBottom: "3px",
};

const codeStyle: React.CSSProperties = {
    fontFamily: "monospace",
    fontSize: "0.9em",
    padding: "1px 4px",
    borderRadius: "3px",
    backgroundColor: "rgba(148, 163, 184, 0.18)",
};

export const aboutObjectDescription = (
    <span>
        Informa ao Google e às IAs (ChatGPT, Gemini, Perplexity) qual é o{" "}
        <strong>tema médico principal</strong> do artigo no Schema.org (JSON-LD).
        Os campos <strong>Tipo</strong> e <strong>Nome</strong> trabalham juntos — se ambos ficarem vazios, o bloco{" "}
        <code style={codeStyle}>about</code> é omitido automaticamente.
    </span>
);

export const aboutTypeDescription = (
    <div>
        <div>Escolha a categoria médica que melhor representa o foco principal do artigo:</div>
        <ul style={listStyle}>
            <li style={itemStyle}>
                <strong>Condição / Doença</strong> (<code style={codeStyle}>MedicalCondition</code>): doenças, patologias ou lesões{" "}
                <em>(ex.: Hérnia de disco, Escoliose, Lesões musculares da coluna)</em>.
            </li>
            <li style={itemStyle}>
                <strong>Procedimento Médico</strong> (<code style={codeStyle}>MedicalProcedure</code>): cirurgias ou intervenções{" "}
                <em>(ex.: Bloqueio da coluna vertebral, Rizotomia, Endoscopia de coluna)</em>.
            </li>
            <li style={itemStyle}>
                <strong>Exame / Teste Médico</strong> (<code style={codeStyle}>MedicalTest</code>): exames diagnósticos{" "}
                <em>(ex.: Ressonância magnética da coluna)</em>.
            </li>
            <li style={itemStyle}>
                <strong>Sintoma</strong> (<code style={codeStyle}>MedicalSymptom</code>): artigos centrados em um sintoma geral{" "}
                <em>(ex.: Dor lombar, Dor nas costas, Dor ciática)</em>.
            </li>
            <li style={itemStyle}>
                <strong>Tratamento / Terapia</strong> (<code style={codeStyle}>MedicalTherapy</code>): terapias não cirúrgicas{" "}
                <em>(ex.: Fisioterapia para coluna, Ortobiológicos na coluna)</em>.
            </li>
            <li style={itemStyle}>
                <strong>Estrutura Anatômica</strong> (<code style={codeStyle}>AnatomicalStructure</code>): partes da anatomia{" "}
                <em>(ex.: Coluna vertebral, Disco intervertebral)</em>.
            </li>
        </ul>
    </div>
);

export const aboutNameDescription = (
    <span>
        Informe apenas o <strong>nome curto e objetivo</strong> do assunto — não precisa colocar o título completo do artigo.{" "}
        <em>
            Ex.: para &ldquo;Hérnia de Disco: Entenda o que é, os sintomas e quando procurar ajuda&rdquo;, preencha apenas{" "}
            <strong>Hérnia de disco</strong>.
        </em>
    </span>
);

export const aboutProcedureTypeDescription = (
    <div>
        <div>
            Opcional — exibido apenas para <code style={codeStyle}>MedicalProcedure</code>. Indica a natureza do procedimento (se vazio, não entra no JSON-LD):
        </div>
        <ul style={listStyle}>
            <li style={itemStyle}>
                <strong>Percutâneo</strong> (<code style={codeStyle}>PercutaneousProcedure</code>): feito por agulha/punção através da pele{" "}
                <em>(ex.: bloqueio/infiltração, rizotomia por radiofrequência)</em>.
            </li>
            <li style={itemStyle}>
                <strong>Cirúrgico</strong> (<code style={codeStyle}>SurgicalProcedure</code>): procedimento cirúrgico{" "}
                <em>(ex.: cirurgia minimamente invasiva, endoscopia de coluna, artrodese)</em>.
            </li>
            <li style={itemStyle}>
                <strong>Não invasivo</strong> (<code style={codeStyle}>NoninvasiveProcedure</code>): sem corte nem punção.
            </li>
        </ul>
    </div>
);

