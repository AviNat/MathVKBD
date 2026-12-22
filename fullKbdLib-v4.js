/*
 * Copyright (c) 2026 Avi Nathan. All rights reserved.
 * No part of this file may be copied, modified or distributed without the written permission of the copyright holder.
 */
/*
 * MoodleMathKeyboard V4 (version 4.5.0 - MoodleMathKeyboard.version)
 * Reusable structured mathematical expression editor and keyboard.
 *
 * Host page requirements:
 *   1. A container DIV.
 *   2. MathJax 3 loaded by the host page.
 *   3. This JavaScript library.
 *   4. new MoodleMathKeyboard({...})
 *
 * The library creates all keyboard DOM and styling dynamically.
 * The host page does not need CSS.
 */
(function () {
"use strict";
/* ============================================================
   MATHJAX QUEUE
   All typesetting of this library (the display of every keyboard, the button labels) runs one after another, and
   the first only after MathJax has started - its own first pass over the page included. Run together, they replaced
   each other's content ("Uncaught Error at e.replace ... updateDocument") and broke MathJax's on-demand loading of
   the html extension (\cssId): the display then showed the raw LaTeX "\cssId{mathKbdCursorMarker1}{|}"
   (fullKBDHarness.html, which loads MathJax without preloading [tex]/html, 2026-10-21).
   ============================================================ */
let MATHJAX_CHAIN = null;

/* task: a function returning a promise (or nothing). Resolves / rejects with the task; the queue goes on either way. */
function queueMathJax(task) {
    let mj = window.MathJax;
    if (!mj || !mj.typesetPromise) {
        return Promise.reject(new Error("MathJax is not loaded"));
    }
    let start = MATHJAX_CHAIN || (mj.startup && mj.startup.promise) || Promise.resolve();
    let run = start.then(task);
    MATHJAX_CHAIN = run.catch(function () {});
    return run;
}
/* ============================================================
   DEFAULT CONFIGURATION
   ============================================================ */
let DEFAULT_CONFIG = {
    divId: null,
    readOnly: false,
    debug: false,
    complexNumbers: true,
    enableEquals: true,
    sets: true,
    multiplicationSymbol: "cdot",
    implicitMultiply: true,
    showImplicitMultiply: true,
    placeholderTooltips: true,
    logicNotation: "symbols",   // and / or: "symbols" ∧ ∨ | "english" AND OR | "language" the words of config.language
    fixedCalculusVariable: null,
    variables: [
        { id: "x", label: "x", latex: "x" },
        { id: "y", label: "y", latex: "y" },
        { id: "z", label: "z", latex: "z" }
    ],
    deltaVariables: [],     // ["x", "t"]: keys Δx, Δt in the variables panel - one variable each, named dx, dt (4.4.0);
                            // an item may be { id: "theta", latex: "\\theta", label: "θ" }
    subscriptLevels: 1,     // 2: a subscript in a subscript, E_{K_A}; 3: one more level (4.5.0)
    functions: {
        logarithmic: true,
        trigonometric: true,
        inverseTrigonometric: true,
        hyperbolic: true,
        inverseHyperbolic: true,
        namedFunction: true
    },
    structures: {
        integral: true,
        evaluation: true,       // F(x)|_a^b - value of an integral between bounds
        summation: true,
        product: true,
        limit: true,
        absoluteValue: true,
        vector: "arrow",        // "none" | "arrow" | "underline" | "both" (two buttons); true = "arrow"
        derivative: true,
        partialDerivative: true
    },
    symbols: {
        infinity: true,
        degrees: true,
        factorial: true,
        approximate: true,
        inequalities: true,
        logic: true
    },
    unitCategories: null,   // null = all unit groups but force / pressure (4.4.0); else { length: true, pressure: true, ... }
    displayChars: null,     // width of the answer box in characters; null = the container's whole width
    getValueFunc: null,
    setValueFunc: null,
    onChange: null
};

let VALUE_TYPE = {
    ALGEBRAIC: 1,
    NATURAL: 2,
    INTEGER: 3,
    VARIABLE: 4,
    IDENTIFIER: 5,
    SUBSCRIPT: 6,
    DIRECTION: 7
};

let PLACEHOLDER_ID = {
    GROUP_CONTENT: 1,
    SET_CONTENT: 2,
    RADICAND: 3,
    ROOT_INDEX: 4,
    NUMERATOR: 5,
    DENOMINATOR: 6,
    SUBSCRIPT: 7,
    LOG_BASE: 8,
    FUNCTION_ARGUMENT: 9,
    VECTOR_NAME: 10,
    EXPONENT: 11,
    FUNCTION_NAME: 12,
    LOWER_BOUND: 13,
    UPPER_BOUND: 14,
    INTEGRAND: 15,
    INTEGRATION_VARIABLE: 16,
    INDEX_VARIABLE: 17,
    START_VALUE: 18,
    END_VALUE: 19,
    SUM_BODY: 20,
    PRODUCT_BODY: 21,
    LIMIT_VARIABLE: 22,
    LIMIT_TARGET: 23,
    LIMIT_DIRECTION: 24,
    LIMIT_BODY: 25,
    DERIVATIVE_VARIABLE: 26,
    DERIVATIVE_EXPRESSION: 27,
    SCIENTIFIC_EXPONENT: 28,
    ABSOLUTE_CONTENT: 29,
    CONJUGATE_CONTENT: 30,
    DIVIDEND: 31,
    DIVISOR: 32
};

let PLACEHOLDER_TEXT = {
    en: {},
    he: {},
    ar: {}
};

PLACEHOLDER_TEXT.en[PLACEHOLDER_ID.GROUP_CONTENT] = "Expression";
PLACEHOLDER_TEXT.he[PLACEHOLDER_ID.GROUP_CONTENT] = "ביטוי";
PLACEHOLDER_TEXT.ar[PLACEHOLDER_ID.GROUP_CONTENT] = "تعبير";

PLACEHOLDER_TEXT.en[PLACEHOLDER_ID.SET_CONTENT] = "Set contents";
PLACEHOLDER_TEXT.he[PLACEHOLDER_ID.SET_CONTENT] = "תכולת הקבוצה";
PLACEHOLDER_TEXT.ar[PLACEHOLDER_ID.SET_CONTENT] = "محتويات المجموعة";

PLACEHOLDER_TEXT.en[PLACEHOLDER_ID.RADICAND] = "Radicand";
PLACEHOLDER_TEXT.he[PLACEHOLDER_ID.RADICAND] = "ביטוי מתחת לשורש";
PLACEHOLDER_TEXT.ar[PLACEHOLDER_ID.RADICAND] = "المقدار تحت الجذر";

PLACEHOLDER_TEXT.en[PLACEHOLDER_ID.ROOT_INDEX] = "Root index";
PLACEHOLDER_TEXT.he[PLACEHOLDER_ID.ROOT_INDEX] = "דרגת השורש";
PLACEHOLDER_TEXT.ar[PLACEHOLDER_ID.ROOT_INDEX] = "دليل الجذر";

PLACEHOLDER_TEXT.en[PLACEHOLDER_ID.NUMERATOR] = "Numerator";
PLACEHOLDER_TEXT.he[PLACEHOLDER_ID.NUMERATOR] = "מונה";
PLACEHOLDER_TEXT.ar[PLACEHOLDER_ID.NUMERATOR] = "البسط";

PLACEHOLDER_TEXT.en[PLACEHOLDER_ID.DENOMINATOR] = "Denominator";
PLACEHOLDER_TEXT.he[PLACEHOLDER_ID.DENOMINATOR] = "מכנה";
PLACEHOLDER_TEXT.ar[PLACEHOLDER_ID.DENOMINATOR] = "المقام";

PLACEHOLDER_TEXT.en[PLACEHOLDER_ID.SUBSCRIPT] = "Index";
PLACEHOLDER_TEXT.he[PLACEHOLDER_ID.SUBSCRIPT] = "אינדקס";
PLACEHOLDER_TEXT.ar[PLACEHOLDER_ID.SUBSCRIPT] = "مؤشر";

PLACEHOLDER_TEXT.en[PLACEHOLDER_ID.LOG_BASE] = "Logarithm base";
PLACEHOLDER_TEXT.he[PLACEHOLDER_ID.LOG_BASE] = "בסיס הלוגריתם";
PLACEHOLDER_TEXT.ar[PLACEHOLDER_ID.LOG_BASE] = "أساس اللوغاريتم";

PLACEHOLDER_TEXT.en[PLACEHOLDER_ID.FUNCTION_ARGUMENT] = "Function argument";
PLACEHOLDER_TEXT.he[PLACEHOLDER_ID.FUNCTION_ARGUMENT] = "ארגומנט הפונקציה";
PLACEHOLDER_TEXT.ar[PLACEHOLDER_ID.FUNCTION_ARGUMENT] = "مدخل الدالة";

PLACEHOLDER_TEXT.en[PLACEHOLDER_ID.VECTOR_NAME] = "Vector name";
PLACEHOLDER_TEXT.he[PLACEHOLDER_ID.VECTOR_NAME] = "שם הווקטור";
PLACEHOLDER_TEXT.ar[PLACEHOLDER_ID.VECTOR_NAME] = "اسم المتجه";

PLACEHOLDER_TEXT.en[PLACEHOLDER_ID.EXPONENT] = "Exponent";
PLACEHOLDER_TEXT.he[PLACEHOLDER_ID.EXPONENT] = "מעריך";
PLACEHOLDER_TEXT.ar[PLACEHOLDER_ID.EXPONENT] = "الأس";

PLACEHOLDER_TEXT.en[PLACEHOLDER_ID.FUNCTION_NAME] = "Function name";
PLACEHOLDER_TEXT.he[PLACEHOLDER_ID.FUNCTION_NAME] = "שם הפונקציה";
PLACEHOLDER_TEXT.ar[PLACEHOLDER_ID.FUNCTION_NAME] = "اسم الدالة";

PLACEHOLDER_TEXT.en[PLACEHOLDER_ID.LOWER_BOUND] = "Lower bound";
PLACEHOLDER_TEXT.he[PLACEHOLDER_ID.LOWER_BOUND] = "גבול תחתון";
PLACEHOLDER_TEXT.ar[PLACEHOLDER_ID.LOWER_BOUND] = "الحد السفلي";

PLACEHOLDER_TEXT.en[PLACEHOLDER_ID.UPPER_BOUND] = "Upper bound";
PLACEHOLDER_TEXT.he[PLACEHOLDER_ID.UPPER_BOUND] = "גבול עליון";
PLACEHOLDER_TEXT.ar[PLACEHOLDER_ID.UPPER_BOUND] = "الحد العلوي";

PLACEHOLDER_TEXT.en[PLACEHOLDER_ID.INTEGRAND] = "Integrand";
PLACEHOLDER_TEXT.he[PLACEHOLDER_ID.INTEGRAND] = "הביטוי לאינטגרציה";
PLACEHOLDER_TEXT.ar[PLACEHOLDER_ID.INTEGRAND] = "المقدار المراد تكامله";

PLACEHOLDER_TEXT.en[PLACEHOLDER_ID.INTEGRATION_VARIABLE] = "Integration variable";
PLACEHOLDER_TEXT.he[PLACEHOLDER_ID.INTEGRATION_VARIABLE] = "משתנה האינטגרציה";
PLACEHOLDER_TEXT.ar[PLACEHOLDER_ID.INTEGRATION_VARIABLE] = "متغير التكامل";

PLACEHOLDER_TEXT.en[PLACEHOLDER_ID.INDEX_VARIABLE] = "Index variable";
PLACEHOLDER_TEXT.he[PLACEHOLDER_ID.INDEX_VARIABLE] = "משתנה האינדקס";
PLACEHOLDER_TEXT.ar[PLACEHOLDER_ID.INDEX_VARIABLE] = "متغير الفهرسة";

PLACEHOLDER_TEXT.en[PLACEHOLDER_ID.START_VALUE] = "Start value";
PLACEHOLDER_TEXT.he[PLACEHOLDER_ID.START_VALUE] = "ערך התחלה";
PLACEHOLDER_TEXT.ar[PLACEHOLDER_ID.START_VALUE] = "قيمة البداية";

PLACEHOLDER_TEXT.en[PLACEHOLDER_ID.END_VALUE] = "End value";
PLACEHOLDER_TEXT.he[PLACEHOLDER_ID.END_VALUE] = "ערך סיום";
PLACEHOLDER_TEXT.ar[PLACEHOLDER_ID.END_VALUE] = "قيمة النهاية";

PLACEHOLDER_TEXT.en[PLACEHOLDER_ID.SUM_BODY] = "Summand";
PLACEHOLDER_TEXT.he[PLACEHOLDER_ID.SUM_BODY] = "האיבר לסכימה";
PLACEHOLDER_TEXT.ar[PLACEHOLDER_ID.SUM_BODY] = "الحد المراد جمعه";

PLACEHOLDER_TEXT.en[PLACEHOLDER_ID.PRODUCT_BODY] = "Product expression";
PLACEHOLDER_TEXT.he[PLACEHOLDER_ID.PRODUCT_BODY] = "הביטוי למכפלה";
PLACEHOLDER_TEXT.ar[PLACEHOLDER_ID.PRODUCT_BODY] = "تعبير حاصل الضرب";

PLACEHOLDER_TEXT.en[PLACEHOLDER_ID.LIMIT_VARIABLE] = "Limit variable";
PLACEHOLDER_TEXT.he[PLACEHOLDER_ID.LIMIT_VARIABLE] = "משתנה הגבול";
PLACEHOLDER_TEXT.ar[PLACEHOLDER_ID.LIMIT_VARIABLE] = "متغير النهاية";

PLACEHOLDER_TEXT.en[PLACEHOLDER_ID.LIMIT_TARGET] = "Limit target";
PLACEHOLDER_TEXT.he[PLACEHOLDER_ID.LIMIT_TARGET] = "ערך היעד";
PLACEHOLDER_TEXT.ar[PLACEHOLDER_ID.LIMIT_TARGET] = "قيمة الاقتراب";

PLACEHOLDER_TEXT.en[PLACEHOLDER_ID.LIMIT_DIRECTION] = "Limit direction";
PLACEHOLDER_TEXT.he[PLACEHOLDER_ID.LIMIT_DIRECTION] = "כיוון ההתקרבות";
PLACEHOLDER_TEXT.ar[PLACEHOLDER_ID.LIMIT_DIRECTION] = "جهة الاقتراب";

PLACEHOLDER_TEXT.en[PLACEHOLDER_ID.LIMIT_BODY] = "Limit expression";
PLACEHOLDER_TEXT.he[PLACEHOLDER_ID.LIMIT_BODY] = "ביטוי הגבול";
PLACEHOLDER_TEXT.ar[PLACEHOLDER_ID.LIMIT_BODY] = "تعبير النهاية";

PLACEHOLDER_TEXT.en[PLACEHOLDER_ID.DERIVATIVE_VARIABLE] = "Differentiation variable";
PLACEHOLDER_TEXT.he[PLACEHOLDER_ID.DERIVATIVE_VARIABLE] = "משתנה הגזירה";
PLACEHOLDER_TEXT.ar[PLACEHOLDER_ID.DERIVATIVE_VARIABLE] = "متغير الاشتقاق";

PLACEHOLDER_TEXT.en[PLACEHOLDER_ID.DERIVATIVE_EXPRESSION] = "Expression";
PLACEHOLDER_TEXT.he[PLACEHOLDER_ID.DERIVATIVE_EXPRESSION] = "ביטוי";
PLACEHOLDER_TEXT.ar[PLACEHOLDER_ID.DERIVATIVE_EXPRESSION] = "تعبير";

PLACEHOLDER_TEXT.en[PLACEHOLDER_ID.SCIENTIFIC_EXPONENT] = "Exponent";
PLACEHOLDER_TEXT.he[PLACEHOLDER_ID.SCIENTIFIC_EXPONENT] = "מעריך";
PLACEHOLDER_TEXT.ar[PLACEHOLDER_ID.SCIENTIFIC_EXPONENT] = "الأس";

PLACEHOLDER_TEXT.en[PLACEHOLDER_ID.ABSOLUTE_CONTENT] = "Expression";
PLACEHOLDER_TEXT.he[PLACEHOLDER_ID.ABSOLUTE_CONTENT] = "ביטוי";
PLACEHOLDER_TEXT.ar[PLACEHOLDER_ID.ABSOLUTE_CONTENT] = "تعبير";

PLACEHOLDER_TEXT.en[PLACEHOLDER_ID.CONJUGATE_CONTENT] = "Conjugate";
PLACEHOLDER_TEXT.he[PLACEHOLDER_ID.CONJUGATE_CONTENT] = "צמוד";
PLACEHOLDER_TEXT.ar[PLACEHOLDER_ID.CONJUGATE_CONTENT] = "المرافق";


let PLACEHOLDER_VALUE_TEXT = {
    en: {},
    he: {},
    ar: {}
};

PLACEHOLDER_VALUE_TEXT.en[PLACEHOLDER_ID.GROUP_CONTENT] = "Algebraic expression";
PLACEHOLDER_VALUE_TEXT.he[PLACEHOLDER_ID.GROUP_CONTENT] = "ביטוי אלגברי";
PLACEHOLDER_VALUE_TEXT.ar[PLACEHOLDER_ID.GROUP_CONTENT] = "تعبير جبري";

PLACEHOLDER_VALUE_TEXT.en[PLACEHOLDER_ID.SET_CONTENT] = "Comma-separated algebraic expressions";
PLACEHOLDER_VALUE_TEXT.he[PLACEHOLDER_ID.SET_CONTENT] = "ביטויים אלגבריים מופרדים בפסיקים";
PLACEHOLDER_VALUE_TEXT.ar[PLACEHOLDER_ID.SET_CONTENT] = "تعابير جبرية مفصولة بفواصل";

PLACEHOLDER_VALUE_TEXT.en[PLACEHOLDER_ID.RADICAND] = "Algebraic expression";
PLACEHOLDER_VALUE_TEXT.he[PLACEHOLDER_ID.RADICAND] = "ביטוי אלגברי";
PLACEHOLDER_VALUE_TEXT.ar[PLACEHOLDER_ID.RADICAND] = "تعبير جبري";

PLACEHOLDER_VALUE_TEXT.en[PLACEHOLDER_ID.ROOT_INDEX] = "Natural number";
PLACEHOLDER_VALUE_TEXT.he[PLACEHOLDER_ID.ROOT_INDEX] = "מספר טבעי";
PLACEHOLDER_VALUE_TEXT.ar[PLACEHOLDER_ID.ROOT_INDEX] = "عدد طبيعي";

PLACEHOLDER_VALUE_TEXT.en[PLACEHOLDER_ID.NUMERATOR] = "Integer";
PLACEHOLDER_VALUE_TEXT.he[PLACEHOLDER_ID.NUMERATOR] = "מספר שלם";
PLACEHOLDER_VALUE_TEXT.ar[PLACEHOLDER_ID.NUMERATOR] = "عدد صحيح";

PLACEHOLDER_VALUE_TEXT.en[PLACEHOLDER_ID.DENOMINATOR] = "Integer";
PLACEHOLDER_VALUE_TEXT.he[PLACEHOLDER_ID.DENOMINATOR] = "מספר שלם";
PLACEHOLDER_VALUE_TEXT.ar[PLACEHOLDER_ID.DENOMINATOR] = "عدد صحيح";

PLACEHOLDER_VALUE_TEXT.en[PLACEHOLDER_ID.DIVIDEND] = "Algebraic expression";
PLACEHOLDER_VALUE_TEXT.he[PLACEHOLDER_ID.DIVIDEND] = "ביטוי אלגברי";
PLACEHOLDER_VALUE_TEXT.ar[PLACEHOLDER_ID.DIVIDEND] = "تعبير جبري";

PLACEHOLDER_VALUE_TEXT.en[PLACEHOLDER_ID.DIVISOR] = "Algebraic expression";
PLACEHOLDER_VALUE_TEXT.he[PLACEHOLDER_ID.DIVISOR] = "ביטוי אלגברי";
PLACEHOLDER_VALUE_TEXT.ar[PLACEHOLDER_ID.DIVISOR] = "تعبير جبري";

PLACEHOLDER_VALUE_TEXT.en[PLACEHOLDER_ID.SUBSCRIPT] = "number, variable or index expression";
PLACEHOLDER_VALUE_TEXT.he[PLACEHOLDER_ID.SUBSCRIPT] = "מספר, משתנה או ביטוי אינדקס";
PLACEHOLDER_VALUE_TEXT.ar[PLACEHOLDER_ID.SUBSCRIPT] = "عدد أو متغير أو تعبير فهرسة";

PLACEHOLDER_VALUE_TEXT.en[PLACEHOLDER_ID.LOG_BASE] = "Algebraic expression";
PLACEHOLDER_VALUE_TEXT.he[PLACEHOLDER_ID.LOG_BASE] = "ביטוי אלגברי";
PLACEHOLDER_VALUE_TEXT.ar[PLACEHOLDER_ID.LOG_BASE] = "تعبير جبري";

PLACEHOLDER_VALUE_TEXT.en[PLACEHOLDER_ID.FUNCTION_ARGUMENT] = "Algebraic expression";
PLACEHOLDER_VALUE_TEXT.he[PLACEHOLDER_ID.FUNCTION_ARGUMENT] = "ביטוי אלגברי";
PLACEHOLDER_VALUE_TEXT.ar[PLACEHOLDER_ID.FUNCTION_ARGUMENT] = "تعبير جبري";

PLACEHOLDER_VALUE_TEXT.en[PLACEHOLDER_ID.VECTOR_NAME] = "One- or two-letter variable, optionally indexed";
PLACEHOLDER_VALUE_TEXT.he[PLACEHOLDER_ID.VECTOR_NAME] = "משתנה בן אות אחת או שתיים, עם אינדקס לפי הצורך";
PLACEHOLDER_VALUE_TEXT.ar[PLACEHOLDER_ID.VECTOR_NAME] = "متغير من حرف أو حرفين، ويمكن أن يتضمن مؤشرًا";

PLACEHOLDER_VALUE_TEXT.en[PLACEHOLDER_ID.EXPONENT] = "Algebraic expression";
PLACEHOLDER_VALUE_TEXT.he[PLACEHOLDER_ID.EXPONENT] = "ביטוי אלגברי";
PLACEHOLDER_VALUE_TEXT.ar[PLACEHOLDER_ID.EXPONENT] = "تعبير جبري";

PLACEHOLDER_VALUE_TEXT.en[PLACEHOLDER_ID.FUNCTION_NAME] = "Identifier";
PLACEHOLDER_VALUE_TEXT.he[PLACEHOLDER_ID.FUNCTION_NAME] = "שם מזהה";
PLACEHOLDER_VALUE_TEXT.ar[PLACEHOLDER_ID.FUNCTION_NAME] = "اسم معرّف";

PLACEHOLDER_VALUE_TEXT.en[PLACEHOLDER_ID.LOWER_BOUND] = "Algebraic expression";
PLACEHOLDER_VALUE_TEXT.he[PLACEHOLDER_ID.LOWER_BOUND] = "ביטוי אלגברי";
PLACEHOLDER_VALUE_TEXT.ar[PLACEHOLDER_ID.LOWER_BOUND] = "تعبير جبري";

PLACEHOLDER_VALUE_TEXT.en[PLACEHOLDER_ID.UPPER_BOUND] = "Algebraic expression";
PLACEHOLDER_VALUE_TEXT.he[PLACEHOLDER_ID.UPPER_BOUND] = "ביטוי אלגברי";
PLACEHOLDER_VALUE_TEXT.ar[PLACEHOLDER_ID.UPPER_BOUND] = "تعبير جبري";

PLACEHOLDER_VALUE_TEXT.en[PLACEHOLDER_ID.INTEGRAND] = "Algebraic expression";
PLACEHOLDER_VALUE_TEXT.he[PLACEHOLDER_ID.INTEGRAND] = "ביטוי אלגברי";
PLACEHOLDER_VALUE_TEXT.ar[PLACEHOLDER_ID.INTEGRAND] = "تعبير جبري";

PLACEHOLDER_VALUE_TEXT.en[PLACEHOLDER_ID.INTEGRATION_VARIABLE] = "Single-letter variable";
PLACEHOLDER_VALUE_TEXT.he[PLACEHOLDER_ID.INTEGRATION_VARIABLE] = "משתנה בן אות אחת";
PLACEHOLDER_VALUE_TEXT.ar[PLACEHOLDER_ID.INTEGRATION_VARIABLE] = "متغير من حرف واحد";

PLACEHOLDER_VALUE_TEXT.en[PLACEHOLDER_ID.INDEX_VARIABLE] = "Single-letter variable";
PLACEHOLDER_VALUE_TEXT.he[PLACEHOLDER_ID.INDEX_VARIABLE] = "משתנה בן אות אחת";
PLACEHOLDER_VALUE_TEXT.ar[PLACEHOLDER_ID.INDEX_VARIABLE] = "متغير من حرف واحد";

PLACEHOLDER_VALUE_TEXT.en[PLACEHOLDER_ID.START_VALUE] = "Integer or algebraic expression";
PLACEHOLDER_VALUE_TEXT.he[PLACEHOLDER_ID.START_VALUE] = "מספר שלם או ביטוי אלגברי";
PLACEHOLDER_VALUE_TEXT.ar[PLACEHOLDER_ID.START_VALUE] = "عدد صحيح أو تعبير جبري";

PLACEHOLDER_VALUE_TEXT.en[PLACEHOLDER_ID.END_VALUE] = "Integer or algebraic expression";
PLACEHOLDER_VALUE_TEXT.he[PLACEHOLDER_ID.END_VALUE] = "מספר שלם או ביטוי אלגברי";
PLACEHOLDER_VALUE_TEXT.ar[PLACEHOLDER_ID.END_VALUE] = "عدد صحيح أو تعبير جبري";

PLACEHOLDER_VALUE_TEXT.en[PLACEHOLDER_ID.SUM_BODY] = "Algebraic expression";
PLACEHOLDER_VALUE_TEXT.he[PLACEHOLDER_ID.SUM_BODY] = "ביטוי אלגברי";
PLACEHOLDER_VALUE_TEXT.ar[PLACEHOLDER_ID.SUM_BODY] = "تعبير جبري";

PLACEHOLDER_VALUE_TEXT.en[PLACEHOLDER_ID.PRODUCT_BODY] = "Algebraic expression";
PLACEHOLDER_VALUE_TEXT.he[PLACEHOLDER_ID.PRODUCT_BODY] = "ביטוי אלגברי";
PLACEHOLDER_VALUE_TEXT.ar[PLACEHOLDER_ID.PRODUCT_BODY] = "تعبير جبري";

PLACEHOLDER_VALUE_TEXT.en[PLACEHOLDER_ID.LIMIT_VARIABLE] = "Single-letter variable";
PLACEHOLDER_VALUE_TEXT.he[PLACEHOLDER_ID.LIMIT_VARIABLE] = "משתנה בן אות אחת";
PLACEHOLDER_VALUE_TEXT.ar[PLACEHOLDER_ID.LIMIT_VARIABLE] = "متغير من حرف واحد";

PLACEHOLDER_VALUE_TEXT.en[PLACEHOLDER_ID.LIMIT_TARGET] = "Algebraic expression";
PLACEHOLDER_VALUE_TEXT.he[PLACEHOLDER_ID.LIMIT_TARGET] = "ביטוי אלגברי";
PLACEHOLDER_VALUE_TEXT.ar[PLACEHOLDER_ID.LIMIT_TARGET] = "تعبير جبري";

PLACEHOLDER_VALUE_TEXT.en[PLACEHOLDER_ID.LIMIT_DIRECTION] = "+ / -";
PLACEHOLDER_VALUE_TEXT.he[PLACEHOLDER_ID.LIMIT_DIRECTION] = "+ / -";
PLACEHOLDER_VALUE_TEXT.ar[PLACEHOLDER_ID.LIMIT_DIRECTION] = "+ / -";

PLACEHOLDER_VALUE_TEXT.en[PLACEHOLDER_ID.LIMIT_BODY] = "Algebraic expression";
PLACEHOLDER_VALUE_TEXT.he[PLACEHOLDER_ID.LIMIT_BODY] = "ביטוי אלגברי";
PLACEHOLDER_VALUE_TEXT.ar[PLACEHOLDER_ID.LIMIT_BODY] = "تعبير جبري";

PLACEHOLDER_VALUE_TEXT.en[PLACEHOLDER_ID.DERIVATIVE_VARIABLE] = "Single-letter variable";
PLACEHOLDER_VALUE_TEXT.he[PLACEHOLDER_ID.DERIVATIVE_VARIABLE] = "משתנה בן אות אחת";
PLACEHOLDER_VALUE_TEXT.ar[PLACEHOLDER_ID.DERIVATIVE_VARIABLE] = "متغير من حرف واحد";

PLACEHOLDER_VALUE_TEXT.en[PLACEHOLDER_ID.DERIVATIVE_EXPRESSION] = "Variable or expression";
PLACEHOLDER_VALUE_TEXT.he[PLACEHOLDER_ID.DERIVATIVE_EXPRESSION] = "משתנה או ביטוי";
PLACEHOLDER_VALUE_TEXT.ar[PLACEHOLDER_ID.DERIVATIVE_EXPRESSION] = "متغير أو تعبير";

PLACEHOLDER_VALUE_TEXT.en[PLACEHOLDER_ID.SCIENTIFIC_EXPONENT] = "Integer";
PLACEHOLDER_VALUE_TEXT.he[PLACEHOLDER_ID.SCIENTIFIC_EXPONENT] = "מספר שלם";
PLACEHOLDER_VALUE_TEXT.ar[PLACEHOLDER_ID.SCIENTIFIC_EXPONENT] = "عدد صحيح";

PLACEHOLDER_VALUE_TEXT.en[PLACEHOLDER_ID.ABSOLUTE_CONTENT] = "Algebraic expression";
PLACEHOLDER_VALUE_TEXT.he[PLACEHOLDER_ID.ABSOLUTE_CONTENT] = "ביטוי אלגברי";
PLACEHOLDER_VALUE_TEXT.ar[PLACEHOLDER_ID.ABSOLUTE_CONTENT] = "تعبير جبري";

PLACEHOLDER_VALUE_TEXT.en[PLACEHOLDER_ID.CONJUGATE_CONTENT] = "Algebraic expression";
PLACEHOLDER_VALUE_TEXT.he[PLACEHOLDER_ID.CONJUGATE_CONTENT] = "ביטוי אלגברי";
PLACEHOLDER_VALUE_TEXT.ar[PLACEHOLDER_ID.CONJUGATE_CONTENT] = "تعبير جبري";

/*
 * Button tooltips, keyed by the English title used in the code.
 * Key labels are never localized - only tooltips (see getLocalizedText).
 */
let TOOLTIP_TEXT = {
    "Power": { he: "חזקה", ar: "قوة" },
    "Square": { he: "ריבוע", ar: "تربيع" },
    "Reciprocal": { he: "הופכי", ar: "مقلوب" },
    "Square root": { he: "שורש ריבועי", ar: "جذر تربيعي" },
    "Nth root": { he: "שורש מסדר n", ar: "جذر نوني" },
    "Subscript": { he: "אינדקס תחתון", ar: "رمز سفلي" },
    "Pi": { he: "פאי", ar: "باي" },
    "Variables and constants": { he: "משתנים וקבועים", ar: "متغيرات وثوابت" },
    "Change (Δ)": { he: "שינוי (Δ)", ar: "التغيّر (Δ)" },
    "Change in": { he: "השינוי ב-", ar: "التغيّر في " },
    "Functions": { he: "פונקציות", ar: "دوال" },
    "Structures": { he: "מבנים", ar: "بنى" },
    "Symbols": { he: "סמלים", ar: "رموز" },
    "Select units": { he: "בחירת יחידות", ar: "اختيار الوحدات" },
    "Fraction / mixed fraction": { he: "שבר / מספר מעורב", ar: "كسر / عدد كسري" },
    "Parentheses": { he: "סוגריים", ar: "أقواس" },
    "Set": { he: "קבוצה", ar: "مجموعة" },
    "Delete left": { he: "מחיקה שמאלה", ar: "حذف إلى اليسار" },
    "Clear all": { he: "ניקוי הכול", ar: "مسح الكل" },
    "Move left": { he: "הזזה שמאלה", ar: "تحريك إلى اليسار" },
    "Move right": { he: "הזזה ימינה", ar: "تحريك إلى اليمين" },
    "Equals / next chain element": { he: "שווה / האיבר הבא בשרשרת", ar: "يساوي / العنصر التالي في السلسلة" },
    "Decimal point": { he: "נקודה עשרונית", ar: "فاصلة عشرية" },
    "Multiply": { he: "כפל", ar: "ضرب" },
    "Minus": { he: "מינוס", ar: "ناقص" },
    "Plus": { he: "פלוס", ar: "زائد" },
    "Scientific notation": { he: "כתיב מדעי", ar: "الصيغة العلمية" },
    "Imaginary unit": { he: "היחידה המדומה", ar: "الوحدة التخيلية" },
    "Euler's number": { he: "המספר e (אוילר)", ar: "عدد أويلر" },
    "Natural logarithm": { he: "לוגריתם טבעי", ar: "اللوغاريتم الطبيعي" },
    "Base 10 logarithm": { he: "לוגריתם לפי בסיס 10", ar: "اللوغاريتم العشري" },
    "Arbitrary-base logarithm": { he: "לוגריתם לפי בסיס כלשהו", ar: "لوغاريتم بأساس اختياري" },
    "Sine": { he: "סינוס", ar: "جيب" },
    "Cosine": { he: "קוסינוס", ar: "جيب التمام" },
    "Tangent": { he: "טנגנס", ar: "ظل" },
    "Inverse sine": { he: "ארקסינוס", ar: "الجيب العكسي" },
    "Inverse cosine": { he: "ארקקוסינוס", ar: "جيب التمام العكسي" },
    "Inverse tangent": { he: "ארקטנגנס", ar: "الظل العكسي" },
    "Hyperbolic sine": { he: "סינוס היפרבולי", ar: "الجيب الزائدي" },
    "Hyperbolic cosine": { he: "קוסינוס היפרבולי", ar: "جيب التمام الزائدي" },
    "Hyperbolic tangent": { he: "טנגנס היפרבולי", ar: "الظل الزائدي" },
    "Inverse hyperbolic sine": { he: "סינוס היפרבולי הפוך", ar: "الجيب الزائدي العكسي" },
    "Inverse hyperbolic cosine": { he: "קוסינוס היפרבולי הפוך", ar: "جيب التمام الزائدي العكسي" },
    "Inverse hyperbolic tangent": { he: "טנגנס היפרבולי הפוך", ar: "الظل الزائدي العكسي" },
    "Named function": { he: "פונקציה עם שם", ar: "دالة مسماة" },
    "Prime": { he: "תג (נגזרת)", ar: "شرطة (مشتقة)" },
    "Absolute value": { he: "ערך מוחלט", ar: "القيمة المطلقة" },
    "Integral": { he: "אינטגרל", ar: "تكامل" },
    "Evaluate between bounds": { he: "הצבת גבולות", ar: "التعويض بين الحدين" },
    "Summation": { he: "סכום", ar: "مجموع" },
    "Product": { he: "מכפלה", ar: "جداء" },
    "Limit": { he: "גבול", ar: "نهاية" },
    "Vector (arrow)": { he: "וקטור (חץ)", ar: "متجه (سهم)" },
    "Vector (underline)": { he: "וקטור (קו תחתון)", ar: "متجه (خط سفلي)" },
    "Conjugate": { he: "צמוד", ar: "المرافق" },
    "Derivative": { he: "נגזרת", ar: "مشتقة" },
    "Partial derivative": { he: "נגזרת חלקית", ar: "مشتقة جزئية" },
    "Open keyboard": { he: "פתיחת המקלדת", ar: "فتح لوحة المفاتيح" },
    "Close": { he: "סגירה", ar: "إغلاق" },
    "Comma": { he: "פסיק", ar: "فاصلة" },
    "And (both)": { he: "וגם (שניהם)", ar: "و (كلاهما)" },
    "Or": { he: "או", ar: "أو" },
    "Infinity": { he: "אינסוף", ar: "ما لا نهاية" },
    "Factorial": { he: "עצרת", ar: "عاملي" },
    "Percent": { he: "אחוז", ar: "نسبة مئوية" },
    "empty set": { he: "קבוצה ריקה", ar: "مجموعة خالية" },
    "Approximately equal": { he: "שווה בקירוב", ar: "يساوي تقريبًا" },
    "Plus or minus": { he: "פלוס מינוס", ar: "زائد أو ناقص" },
    "Minus or plus": { he: "מינוס פלוס", ar: "ناقص أو زائد" },
    "Natural numbers": { he: "מספרים טבעיים", ar: "الأعداد الطبيعية" },
    "Integers": { he: "מספרים שלמים", ar: "الأعداد الصحيحة" },
    "Rational numbers": { he: "מספרים רציונליים", ar: "الأعداد النسبية" },
    "Real numbers": { he: "מספרים ממשיים", ar: "الأعداد الحقيقية" },
    "Complex numbers": { he: "מספרים מרוכבים", ar: "الأعداد المركبة" },
    "Less than": { he: "קטן מ-", ar: "أصغر من" },
    "Less than or equal": { he: "קטן או שווה", ar: "أصغر من أو يساوي" },
    "Greater than": { he: "גדול מ-", ar: "أكبر من" },
    "Greater than or equal": { he: "גדול או שווה", ar: "أكبر من أو يساوي" },
    "Not equal": { he: "שונה", ar: "لا يساوي" },
    "For all": { he: "לכל", ar: "لكل" },
    "Exists": { he: "קיים", ar: "يوجد" },
    "Member of": { he: "שייך ל-", ar: "ينتمي إلى" },
    "Not a member of": { he: "לא שייך ל-", ar: "لا ينتمي إلى" },
    "Implies": { he: "גורר", ar: "يستلزم" },
    "Degrees": { he: "מעלות", ar: "درجات" },
    "Angle": { he: "זווית", ar: "زاوية" },
    "Triangle": { he: "משולש", ar: "مثلث" },
    "Congruent": { he: "חופף", ar: "متطابق" },
    "Similar": { he: "דומה", ar: "متشابه" },
    "Parallel": { he: "מקביל", ar: "يوازي" },
    "Perpendicular": { he: "מאונך", ar: "عمودي على" }
};
/* ============================================================
   CONSTRUCTOR
   ============================================================ */
function MoodleMathKeyboard(options) {
    let key;
    options = options || {};
    this.config = {};
    for (key in DEFAULT_CONFIG) {
        if (Object.prototype.hasOwnProperty.call(DEFAULT_CONFIG, key)) {
            this.config[key] = DEFAULT_CONFIG[key];
        }
    }
    for (key in options) {
        if (Object.prototype.hasOwnProperty.call(options, key)) {
            this.config[key] = options[key];
        }
    }
    this.nextId = 1;
    this.editorAST = this.makeChain();
    this.cursor = {
        seqId: this.editorAST.elements[0].id,
        offset: 0,
        textNodeId: null,
        charOffset: null
    };
    this.openPanels = {
        variables: false,
        functions: false,
        symbols: false,
        structures: false,
        units: false
    };
    this.mathJaxPromise = Promise.resolve();
    this.root = null;
    this.display = null;
    this.keyboardArea = null;
    this.mainPanel = null;
    this.sidePanelsArea = null;
    this.panelElements = {};
    this.debugLatex = null;
    this.debugAST = null;
    this.unitValue = "";
    this.unitScale = 1;

    this.popup = null;
    this.dragBar = null;
    this.isDragging = false;
    this.dragDX = 0;
    this.dragDY = 0;
    this.keyboardToggleButton = null;
    this.placeholderTooltip = null;
       
    if (!window.MoodleMathKeyboardInstanceCounter) {
        window.MoodleMathKeyboardInstanceCounter = 0;
    }
    window.MoodleMathKeyboardInstanceCounter += 1;
    this.cursorMarkerId = "mathKbdCursorMarker" + window.MoodleMathKeyboardInstanceCounter;
    this.probes = null;   // the cursor places while drawing for a click (placeCursorAt)
    this.caret = null;
    this.displayContainer = null;
    this.init();
        
    if (this.config.physicalKeyboard !== false) {
        this.installPhysicalKeyboard();
    }
}

/*
 * A click on the display puts the cursor at the place nearest the click (4.3.0). The places come from a hidden copy
 * of the display drawn with a probe at each one (probeMarkerLatex). Nearest: the horizontal distance first; the
 * height decides between places at the same x (x³|y: the end of the exponent, or the place before y) - the click
 * at the exponent's height goes into the exponent. With the implicit · shown, its side decides (implicitDotBefore).
 * Resolves true when the cursor moved; nothing changes when the answer changed meanwhile (a key pressed).
 */
MoodleMathKeyboard.prototype.placeCursorAt = function (clientX, clientY) {
    let self = this;
    if (!this.display || !window.MathJax || !window.MathJax.typesetPromise) return Promise.resolve(false);

    let before = this.getEditingDisplayLatex();
    let markerId = this.cursorMarkerId;
    let probeId = markerId + "Probe";
    let latex, places;

    /* the copy's ids differ from the display's (the cursor marker, the placeholders' ids come from cursorMarkerId) */
    this.probes = [];
    this.cursorMarkerId = probeId;
    try {
        latex = this.getEditingDisplayLatex();
    } finally {
        places = this.probes;
        this.probes = null;
        this.cursorMarkerId = markerId;
    }

    let displayRect = this.display.getBoundingClientRect();
    let x = clientX - displayRect.left;
    let y = clientY - displayRect.top;
    let copy = this.display.cloneNode(false);
    copy.style.position = "absolute";
    copy.style.left = this.display.offsetLeft + "px";
    copy.style.top = this.display.offsetTop + "px";
    copy.style.width = this.display.offsetWidth + "px";
    copy.style.height = this.display.offsetHeight + "px";
    copy.style.visibility = "hidden";
    copy.style.pointerEvents = "none";
    copy.setAttribute("aria-hidden", "true");

    function removeCopy() {
        if (window.MathJax.typesetClear) window.MathJax.typesetClear([copy]);
        if (copy.parentNode) copy.parentNode.removeChild(copy);
    }

    return queueMathJax(function () {
        self.displayContainer.appendChild(copy);
        copy.textContent = "\\(" + latex + "\\)";
        return window.MathJax.typesetPromise([copy]);
    }).then(function () {
        copy.scrollLeft = self.display.scrollLeft;
        let place = self.nearestProbe(copy, probeId, places, x, y);
        removeCopy();
        if (!place || self.getEditingDisplayLatex() !== before) return false;
        self.cursor = place;
        self.render();
        return true;
    }, function () {
        removeCopy();
        return false;
    });
};
/* the place of the probe nearest (x, y) - relative to the copy's box; only places the arrows can reach */
MoodleMathKeyboard.prototype.nearestProbe = function (copy, probeId, places, x, y) {
    let self = this;
    let map = this.buildCursorMap();
    let box = copy.getBoundingClientRect();
    let best = null;
    let bestScore = Infinity;
    let i;

    for (i = 0; i < places.length; i += 1) {
        let marker = document.getElementById(probeId + "P" + i);
        if (!marker) continue;
        if (!map.some(function (p) { return self.cursorEquals(p, places[i]); })) continue;

        let r = marker.getBoundingClientRect();
        let left = r.left - box.left;
        let top = r.top - box.top;
        let bottom = r.bottom - box.top;
        let dx = Math.abs(x - left);
        let dy = Math.max(0, top - y, y - bottom);
        /* outside the probe's height counts twice; the distance from its middle decides between places at one x */
        let score = dx + 2 * dy + 0.5 * Math.abs(y - (top + bottom) / 2);

        if (score < bestScore) {
            bestScore = score;
            best = places[i];
        }
    }

    return best;
};

MoodleMathKeyboard.prototype.positionCaret = function () {
    if (!this.caret) return;

    let marker = document.getElementById(this.cursorMarkerId);
    if (!marker) {
        this.caret.style.display = "none";
        return;
    }

    let markerRect = marker.getBoundingClientRect();
    let containerRect = this.displayContainer.getBoundingClientRect();

    marker.style.opacity = "0";
    this.caret.style.left = (markerRect.left - containerRect.left) + "px";
    this.caret.style.top = (markerRect.top - containerRect.top) + "px";
    this.caret.style.height = markerRect.height + "px";
    this.caret.style.display = "block";
};

/* ============================================================
   physical keys
   ============================================================ */
MoodleMathKeyboard.prototype.findVariableForKey = function (key) {
    let i;
    let def;

    for (i = 0; i < this.config.variables.length; i += 1) {
        def = this.config.variables[i];

        if (def.id === key) return def;
        if (def.label === key) return def;
    }

    return null;
};
MoodleMathKeyboard.prototype.installPhysicalKeyboard = function () {
    let self = this;

    this.physicalKeyHandler = function (event) {
        self.handlePhysicalKey(event);
    };

    document.addEventListener("keydown", this.physicalKeyHandler);
};

MoodleMathKeyboard.prototype.getPlaceholderInfo = function(seq) {
    if (!seq) return null;

    let parentInfo = this.findParent(this.editorAST, seq.id);

    if (!parentInfo || !parentInfo.parent) return null;

    let def = this.getNodeDefinition(parentInfo.parent);

    if (!def || !def.children || !def.children[parentInfo.key]) {
        return null;
    }

    let childDef = def.children[parentInfo.key];

    if (!childDef.placeholder) return null;

    let placeholderId = childDef.placeholder;

    if (typeof placeholderId === "function") {
        placeholderId = placeholderId(parentInfo.parent, this);
    }

    let rule = SYNTAX_RULES[seq.syntax];
    let valueType = rule && rule.valueType
        ? rule.valueType
        : VALUE_TYPE.ALGEBRAIC;

    return {
        placeholderId: placeholderId,
        valueType: valueType
    };
};
MoodleMathKeyboard.prototype.placeholderLatex = function(seq) {
    if (!this.config.placeholderTooltips) {
        return "\\square";
    }

    let info = this.getPlaceholderInfo(seq);

    if (!info) {
        return "\\square";
    }

    let id = this.cursorMarkerId + "Placeholder" + seq.id;

    return "\\square\\cssId{" + id + "}{\\vphantom{X}}";
};
/* showImplicitMultiply is display only - it is checked by the renderer, not here, so it never changes the meaning */
MoodleMathKeyboard.prototype.editorNodesImplicitlyMultiply = function(left, right) {
    if (!left || !right) return false;

    let leftTypes = [
        "number",
        "scientific",
        "variable",
        "indexedVariable",
        "group",
        "power",
        "sqrt",
        "nthRoot",
        "fraction",
        "simpleFraction",
        "function",
        "namedFunction",
        "absolute",
        "vector",
        "evaluation"
    ];

    let rightTypes = [
        "number",
        "variable",
        "power",
        "indexedVariable",
        "group",
        "sqrt",
        "nthRoot",
        "fraction",
        "simpleFraction",
        "function",
        "namedFunction",
        "absolute",
        "vector",
        "evaluation"
    ];

    if (leftTypes.indexOf(left.type) < 0 || rightTypes.indexOf(right.type) < 0) {
        return false;
    }

    if (left.type === "number" && right.type === "number") {
        return false;
    }

    if (left.type === "variable" && right.type === "number" && left.allowDigitSuffix) {
        return false;
    }

    return true;
};
/* ============================================================
   NODE FACTORIES
   ============================================================ */
MoodleMathKeyboard.prototype.newId = function () {
    let value = this.nextId;
    this.nextId += 1;
    return value;
};
MoodleMathKeyboard.prototype.makeSequence = function (items, syntax) {
    return {
        id: this.newId(),
        type: "sequence",
        items: items || [],
        syntax: syntax || "expression"
    };
};
MoodleMathKeyboard.prototype.makeChain = function () {
    return {
        id: this.newId(),
        type: "chain",
        elements: [this.makeSequence([])]
    };
};
MoodleMathKeyboard.prototype.makeNumber = function (text) {
    return {
        id: this.newId(),
        type: "number",
        text: text
    };
};
MoodleMathKeyboard.prototype.makeVariable = function(def, typed) {
    return {
        id: this.newId(),
        type: "variable",
        name: def.id,
        latex: def.latex || def.label || def.id,
        allowDigitSuffix: typed === true
    };
};
/* a variable's LaTeX: its name, or its LaTeX command (\alpha) in braces */
MoodleMathKeyboard.prototype.identifierLatex = function (name, latex) {
    return latex && latex.charAt(0) === "\\" ? "{" + latex + "}" : (name || "");
};
MoodleMathKeyboard.prototype.makeConstant = function (name, latex) {
    return {
        id: this.newId(),
        type: "constant",
        name: name,
        latex: latex
    };
};
/* ============================================================
   TREE WALKING
   ============================================================ */
MoodleMathKeyboard.prototype.eachChild = function(node, callback) {
    this.forEachChild(node, function(child) {
        callback(child);
    });
};
MoodleMathKeyboard.prototype.findNode = function (node, nodeId) {
    let self = this;
    let result = null;
    if (!node) return null;
    if (node.id === nodeId) return node;
    this.eachChild(node, function (child) {
        if (result) return;
        result = self.findNode(child, nodeId);
    });
    return result;
};
MoodleMathKeyboard.prototype.findParent = function(node, nodeId) {
    let self = this;
    let result = null;

    if (!node) return null;

    this.forEachChild(node, function(child, key, index) {
        if (result) return;

        if (child.id === nodeId) {
            result = {
                parent: node,
                key: key,
                index: index
            };
            return;
        }

        result = self.findParent(child, nodeId);
    });

    return result;
};
MoodleMathKeyboard.prototype.currentSequence = function () {
    return this.findNode(this.editorAST, this.cursor.seqId);
};
/* ============================================================
   CURSOR MAP
   ============================================================ */
MoodleMathKeyboard.prototype.buildCursorMap = function () {
    let self = this;
    let map = [];
   
    function pushSequencePosition(seq, offset) {
        map.push({
            seqId: seq.id,
            offset: offset,
            textNodeId: null,
            charOffset: null
        });
    }

    function walk(node) {
        let i;

        if (!node) return;

        if (node.type === "sequence") {
            pushSequencePosition(node, 0);

            for (i = 0; i < node.items.length; i += 1) {
                walk(node.items[i]);
                pushSequencePosition(node, i + 1);
            }

            return;
        }

        /*
         * A number: only the places between its digits (2026-10-24). Before and after it are the sequence's places -
         * listing them twice made an arrow key "stop" without moving (two extra presses per number: x ± 2 ← ← stayed
         * before the 2).
         */
        if (node.type === "number") {
            for (i = 1; i < node.text.length; i += 1) {
                map.push({
                    seqId: null,
                    offset: null,
                    textNodeId: node.id,
                    charOffset: i
                });
            }

            return;
        }

        self.forEachCursorChild(node, function(child) {
            walk(child);
        });
    }

    walk(this.editorAST);

    let compact = [];
    let j;

    for (j = 0; j < map.length; j += 1) {
        if (compact.length === 0) {
            compact.push(map[j]);
            continue;
        }

        let previous = compact[compact.length - 1];
        let current = map[j];
        let duplicate = false;

        if (previous.textNodeId !== null && current.seqId !== null) {

            let numberNode = self.findNode(self.editorAST, previous.textNodeId);

            let parentInfo = self.findParent(self.editorAST, previous.textNodeId);

            if (numberNode &&
                parentInfo &&
                parentInfo.parent.type === "sequence" &&
                previous.charOffset === numberNode.text.length &&
                current.seqId === parentInfo.parent.id &&
                current.offset === parentInfo.index + 1) {

                duplicate = true;
            }
        }

        if (!duplicate) {
            compact.push(current);
        }
    }

    return compact;
};
MoodleMathKeyboard.prototype.cursorEquals = function (a, b) {
    return a.seqId === b.seqId &&
           a.offset === b.offset && a.textNodeId === b.textNodeId && a.charOffset === b.charOffset;
};
MoodleMathKeyboard.prototype.moveCursor = function (delta) {

    if (delta > 0) {
        let context = this.getNamedFunctionCursorContext();

        if (context && context.state === "AFTER_NAME") {

            this.cursor = {
                seqId: context.functionNode.argument.id,
                offset: 0,
                textNodeId: null,
                charOffset: null
            };

            this.render();
            return;
        }
    }

    /* A_1B_2 →: leaving the index of the last point of a vector name leaves the vector */
    let pointIndex = delta > 0 ? this.vectorPointIndexContext() : null;

    /* the cursor at the start / end of a number (after typing digits) is the sequence's place there */
    this.normalizeCursorToSequence();

    let map = this.buildCursorMap();

    let i;
    let index = -1;

    for (i = 0; i < map.length; i += 1) {
        if (this.cursorEquals(map[i], this.cursor)) {
            index = i;
            break;
        }
    }

    if (index < 0) {
        if (map.length > 0) this.cursor = map[0];
        this.render();
        return;
    }

    index += delta;

    if (index < 0) index = 0;
    if (index >= map.length) index = map.length - 1;

    if (pointIndex &&
        map[index].seqId === pointIndex.nameSequence.id &&
        map[index].offset === pointIndex.nameSequence.items.length &&
        index + 1 < map.length) {
        index += 1;
    }

    this.cursor = map[index];

    this.render();
};
/* ============================================================
   BASIC INSERTION
   ============================================================ */
MoodleMathKeyboard.prototype.syntaxAllows = function(actionType) {
    let syntax = this.currentSyntax();
    let rule = SYNTAX_RULES[syntax];

    if (!rule) return true;

    /*
     * Auto exit (rule.autoExit): an action this slot does not accept, typed
     * after the slot has content, moves the cursor to the next slot of the
     * structure (cursor.order in NODE_DEFS) or after the structure, and is
     * tried there:  3/4 +  ->  3/4 + ;  ⁿ√ 3 x  ->  ∛x ;  3×10^5 π  ->  3×10^5 π.
     * If it is not accepted there either, the cursor goes back: nothing changes.
     * In a vector's name or point index, the same for every slot: the action leaves the vector (exitVector).
     */
    if (rule.allow.indexOf(actionType) < 0 || (rule.validate && !rule.validate(this, actionType)) ||
        this.vectorKeyBelongsOutside(actionType)) {
        let saved = this.cursor;

        if (this.exitVector(actionType) ||
            rule.autoExit && (rule.autoExitExcept || []).indexOf(actionType) < 0 && this.autoExitSlot()) {
            if (this.syntaxAllows(actionType)) return true;
            this.cursor = saved;
        }

        return false;
    }

    let actionRule = ACTION_RULES[actionType];
    if (actionRule && actionRule.validate && !actionRule.validate(this, actionType)) return false;

    if (rule.maxChars !== undefined && (actionType === "variable" || actionType === "digit")) {

        let seq = this.currentOrContainingSequence();

        if (seq && this.sequenceCharCount(seq) >= rule.maxChars) {
            /* a full vector name (AB): the letter goes after the vector, AB⃗·C */
            let saved = this.cursor;

            if (this.exitVector(actionType)) {
                if (this.syntaxAllows(actionType)) return true;
                this.cursor = saved;
            }
            return false;
        }
    }
    return true;
};
/*
 * Auto exit (used by syntaxAllows for rules with autoExit): move the cursor
 * to the start of the next slot of the current structure, in the slot order
 * of NODE_DEFS (cursor.order), or right after the structure from its last
 * slot. Only once the slot has content - an operator alone (a sign) does not
 * count - so an empty slot is never left behind.
 * Returns true when the cursor was moved.
 */
MoodleMathKeyboard.prototype.autoExitSlot = function() {
    /* While typing digits the cursor is inside the number node, not in the sequence. */
    let seq = this.currentOrContainingSequence();
    if (!seq) return false;

    let hasContent = seq.items.some(function (item) { return item.type !== "operator"; });
    if (!hasContent) return false;

    let slot = this.findParent(this.editorAST, seq.id);
    if (!slot) return false;

    let structure = slot.parent;
    let slots = [];

    this.forEachCursorChild(structure, function (child) {
        if (child && child.type === "sequence") slots.push(child);
    });

    let index = slots.indexOf(seq);

    if (index >= 0 && index + 1 < slots.length) {
        this.cursor = { seqId: slots[index + 1].id, offset: 0, textNodeId: null, charOffset: null };
        return true;
    }

    let outer = this.findParent(this.editorAST, structure.id);
    if (!outer || outer.parent.type !== "sequence" || outer.key !== "items") return false;

    this.cursor = { seqId: outer.parent.id, offset: outer.index + 1, textNodeId: null, charOffset: null };
    return true;
};
MoodleMathKeyboard.prototype.getNamedFunctionFromNameSlot = function() {
    let seq = this.currentSequence();

    if (!seq || seq.items.length === 0) {
        return null;
    }

    let info = this.findParent(this.editorAST, seq.id);

    if (!info || !info.parent || info.parent.type !== "variableName") {
        return null;
    }

    if (info.key !== "variable" && info.key !== "subscript") {
        return null;
    }

    let variableName = info.parent;

    let parentInfo = this.findParent(this.editorAST, variableName.id);

    if (!parentInfo || !parentInfo.parent || parentInfo.parent.type !== "namedFunction" || parentInfo.key !== "name") {
        return null;
    }

    return parentInfo.parent;
};
MoodleMathKeyboard.prototype.currentOrContainingSequence = function() {
    let seq = this.currentSequence();

    if (seq) return seq;

    if (this.cursor.textNodeId !== null) {
        let info = this.findParent(this.editorAST, this.cursor.textNodeId);

        if (info && info.parent && info.parent.type === "sequence") {
            return info.parent;
        }
    }

    return null;
};
MoodleMathKeyboard.prototype.getOperatorDefinition = function(op) {
    return OPERATOR_DEFS[op] || null;
};

MoodleMathKeyboard.prototype.normalizeCursorToSequence = function() {
    if (this.cursor.textNodeId === null) return true;

    let node = this.findNode(this.editorAST, this.cursor.textNodeId);

    if (!node || node.type !== "number") {
        return false;
    }

    let parentInfo = this.findParent(this.editorAST, node.id);

    if (!parentInfo || !parentInfo.parent || parentInfo.parent.type !== "sequence") {
        return false;
    }

    let seq = parentInfo.parent;
    let pos = this.cursor.charOffset;

    if (pos === 0) {
        this.cursor = { seqId: seq.id, offset: parentInfo.index, textNodeId: null, charOffset: null };
        return true;
    }

    if (pos === node.text.length) {
        this.cursor = { seqId: seq.id, offset: parentInfo.index + 1, textNodeId: null, charOffset: null };
        return true;
    }

    return false;
};
MoodleMathKeyboard.prototype.insertIntoSequence = function(node) {
    if (!this.normalizeCursorToSequence()) return false;

    let seq = this.currentSequence();
    if (!seq || seq.type !== "sequence") return false;

    seq.items.splice(this.cursor.offset, 0, node);
    this.cursor.offset += 1;
    return true;
};

MoodleMathKeyboard.prototype.insertDigit = function (digit) {
    let node;
    let seq;

    if (!this.syntaxAllows("digit")) {
        return;
    }

    let syntax = this.currentSyntax();   // after syntaxAllows: it can move the cursor out of a slot (AB⃗ then 2)

    if (syntax === "functionName" || syntax === "variableNamePart") {

        if (!this.syntaxAllows("digit")) return;

        if (this.insertIntoSequence({
            id: this.newId(),
            type: "identifierChar",
            text: digit
        })) {
            this.changed();
            this.advanceIfNeeded();
        }

        return;
    }
    if (this.cursor.textNodeId !== null) {
        node = this.findNode(this.editorAST, this.cursor.textNodeId);
        if (node && node.type === "number") {
            node.text =
                node.text.substring(0, this.cursor.charOffset) + digit + node.text.substring(this.cursor.charOffset);
            this.cursor.charOffset += 1;
            this.changed();
            return;
        }
    }
    if (!this.normalizeCursorToSequence()) return;
    seq = this.currentSequence();
    if (!seq) return;

    let previous = null;

    if (seq && this.cursor.offset > 0) {
        previous = seq.items[this.cursor.offset - 1];
    }

    if (previous && previous.type === "variable" && previous.allowDigitSuffix) {

        previous.name += digit;
        previous.latex += digit;
        this.changed();
        return;
    }


    if (this.cursor.offset > 0) {
        node = seq.items[this.cursor.offset - 1];
        if (node && node.type === "number") {
            node.text += digit;
            this.cursor = {
                seqId: null,
                offset: null,
                textNodeId: node.id,
                charOffset: node.text.length
            };
            this.changed();
            return;
        }
    }
    /* right before a number: the digit joins it (5 typed before 12 gives 512, not 5·12) */
    node = seq.items[this.cursor.offset];
    if (node && node.type === "number") {
        node.text = digit + node.text;
        this.cursor = {
            seqId: null,
            offset: null,
            textNodeId: node.id,
            charOffset: 1
        };
        this.changed();
        return;
    }
    node = this.makeNumber(digit);
    seq.items.splice(this.cursor.offset, 0, node);
    this.cursor = {
        seqId: null,
        offset: null,
        textNodeId: node.id,
        charOffset: 1
    };
    this.changed();
};

MoodleMathKeyboard.prototype.insertDecimal = function () {
    if (!this.syntaxAllows("decimal")) return;

    let node;
    let seq;
    if (this.inNaturalNumberSlot()) return;

    if (this.cursor.textNodeId !== null) {
        node = this.findNode(this.editorAST, this.cursor.textNodeId);
        if (node && node.type === "number" && node.text.indexOf(".") < 0) {
            if (this.cursor.charOffset === 0) {
                node.text = "0." + node.text;
                this.cursor.charOffset = 2;
            } else {
                node.text =
                    node.text.substring(0, this.cursor.charOffset) + "." + node.text.substring(this.cursor.charOffset);
                this.cursor.charOffset += 1;
            }
            this.changed();
        }
        return;
    }
    if (!this.normalizeCursorToSequence()) return;
    seq = this.currentSequence();
    if (this.cursor.offset > 0) {
        node = seq.items[this.cursor.offset - 1];
        if (node && node.type === "number" && node.text.indexOf(".") < 0) {
            node.text += ".";
            this.cursor = {
                seqId: null,
                offset: null,
                textNodeId: node.id,
                charOffset: node.text.length
            };
            this.changed();
            return;
        }
    }
    node = this.makeNumber("0.");
    seq.items.splice(this.cursor.offset, 0, node);
    this.cursor = {
        seqId: null,
        offset: null,
        textNodeId: node.id,
        charOffset: 2
    };
    this.changed();
};
MoodleMathKeyboard.prototype.insertOperator = function(op, explicit) {
    let def = this.getOperatorDefinition(op);
    let actionType = def ? def.actionType : "relation";
    if (!this.syntaxAllows(actionType)) return;
    if (!this.normalizeCursorToSequence()) return;
    let seq = this.currentSequence();
    if (!seq) return;

    if ((this.currentSyntax() === "signedInteger") && (op === "+" || op === "-")) {
        seq.items.push({ id: this.newId(), type: "operator", op: op, explicit: true });
        this.cursor = { seqId: seq.id, offset: seq.items.length, textNodeId: null, charOffset: null };
        this.changed();
        return;
    }
    if (( this.currentSyntax() === "limitDirection") && (op === "+" || op === "-")) {
         seq.items.push({ id: this.newId(), type: "operator", op: op, explicit: true });
        this.cursor = { seqId: seq.id, offset: seq.items.length, textNodeId: null, charOffset: null };
        this.changed();
        this.advanceIfNeeded();
        return;
    }

    seq.items.splice(this.cursor.offset, 0, { id: this.newId(), type: "operator", op: op, explicit: explicit !== false });
    this.cursor.offset += 1;
    this.changed();
};

MoodleMathKeyboard.prototype.insertVariable = function(def, typed) {
    /*
     * A_1 B: in the index of a vector point, a letter after an operand (not
     * after + or -) starts the next point. Ignored when the name is full.
     */
    let pointIndex = this.vectorPointIndexContext();

    if (pointIndex) {
        let before = this.nodeBeforeCursor();

        if (before && before.type !== "operator" && before.type !== "separator") {
            let saved = this.cursor;

            this.cursor = { seqId: pointIndex.nameSequence.id, offset: pointIndex.position + 1, textNodeId: null, charOffset: null };

            if (!this.syntaxAllows("variable")) {
                this.cursor = saved;
                return;
            }
        }
    }

    if (!this.syntaxAllows("variable")) return;

    if (this.currentSyntax() === "functionName" || this.currentSyntax() === "variableNamePart") {

        if (this.insertIntoSequence({
            id: this.newId(),
            type: "identifierChar",
            text: def.id,
            latex: def.latex
        })) {
            this.changed();
            this.advanceIfNeeded();
        }

        return;
    }

    if (this.insertIntoSequence(this.makeVariable(def, typed))) {
        this.changed();
        this.advanceIfNeeded();
    }
};
MoodleMathKeyboard.prototype.insertConstant = function (name, latex) {
    let syntax = this.currentSyntax();

    if (!this.syntaxAllows("constant") && !this.syntaxAllows("symbol")) return;
    if (this.insertIntoSequence(this.makeConstant(name, latex))) {
        this.changed();
    }
};
/* ============================================================
   STRUCTURAL INSERTION
   ============================================================ */
MoodleMathKeyboard.prototype.insertAndEnter = function (node, targetSequence) {
    if (!this.insertIntoSequence(node)) return;
    this.cursor = {
        seqId: targetSequence.id,
        offset: 0,
        textNodeId: null,
        charOffset: null
    };
    this.changed();
};
MoodleMathKeyboard.prototype.insertGroup = function () {

    if (!this.syntaxAllows("group")) return;

    let content = this.makeSequence([], "parenthesesContent");

    this.insertAndEnter({id: this.newId(), type: "group",content: content}, content);

};
MoodleMathKeyboard.prototype.insertSet = function() {
    if (!this.config.sets) return;      // also blocks the "{" physical key
    if (!this.syntaxAllows("set")) return;

    let content = this.makeSequence([], "setContent");
    let node = { id: this.newId(), type: "set", content: content };

    this.insertAndEnter(node, content);
};
MoodleMathKeyboard.prototype.insertSqrt = function () {
    if (!this.syntaxAllows("sqrt")) return;

    let content = this.makeSequence([]);
    this.insertAndEnter({
        id: this.newId(),
        type: "sqrt",
        argument: content
    }, content);
};
MoodleMathKeyboard.prototype.insertNthRoot = function() {
    if (!this.syntaxAllows("nthRoot")) return;

    let index = this.makeSequence([], "natural");
    let content = this.makeSequence([], "expression");
    let node = { id: this.newId(), type: "nthRoot", index: index, content: content };

    if (!this.insertIntoSequence(node)) return;

    this.cursor = { seqId: index.id, offset: 0, textNodeId: null, charOffset: null };
    this.changed();
};
MoodleMathKeyboard.prototype.takePreviousAsBase = function () {
    if (!this.normalizeCursorToSequence()) return null;
    let seq = this.currentSequence();
    if (!seq || this.cursor.offset <= 0) return null;
    let previous = seq.items[this.cursor.offset - 1];
    if (previous.type === "operator" || previous.type === "separator") return null;
    seq.items.splice(this.cursor.offset - 1, 1);
    this.cursor.offset -= 1;
    return previous;
};

MoodleMathKeyboard.prototype.insertFixedExponent = function(exponentText) {

    if (exponentText === "-1") {

        /*
         * f_2|  ->  f_2 |
         *
         * This is for an indexed variable which has not yet
         * been converted to a namedFunction.
         */
        this.exitIndexedVariableSubscript();

        /*
         * This is the path where the namedFunction structure
         * already exists.
         */
        let context = this.getNamedFunctionCursorContext();

        if (context &&
            (context.state === "FUNCTION_NAME" ||
             context.state === "SUBSCRIPT" ||
             context.state === "AFTER_NAME")) {

            let namedFunction = context.functionNode;

            namedFunction.primeOrder = 0;
            namedFunction.inverseFunction = true;

            this.cursor = {
                seqId: namedFunction.argument.id,
                offset: 0,
                textNodeId: null,
                charOffset: null
            };

            this.changed();
            return;
        }
    }

    if (!this.syntaxAllows("fixedExponent")) return;

    let base = this.takePreviousAsBase();
    if (!base) return;

    let node = {
        id: this.newId(),
        type: "power",
        base: base,
        fixedExponent: exponentText
    };

    if (this.insertIntoSequence(node)) {
        this.changed();
    }
};
/* how many subscripts the cursor is in: 0 outside, 1 in x_□, 2 in E_{K_□} (config.subscriptLevels, 4.5.0) */
MoodleMathKeyboard.prototype.subscriptDepth = function () {
    let depth = 0;
    let id = this.cursor.seqId;
    let info = this.findParent(this.editorAST, id);

    while (info && info.parent) {
        if (info.parent.type === "indexedVariable" && info.key === "subscript") depth += 1;
        id = info.parent.id;
        info = this.findParent(this.editorAST, id);
    }

    return depth;
};
MoodleMathKeyboard.prototype.insertSubscript = function () {
    if (!this.syntaxAllows("subscript")) return;
    if (!this.normalizeCursorToSequence()) return;

    let seq = this.currentSequence();
    if (!seq || this.cursor.offset <= 0) return;

    /* vector name: each point gets its own index, A_1B_2 */
    if (this.isVectorNameSequence(seq)) {
        let point = seq.items[this.cursor.offset - 1];

        if (point.type !== "identifierChar" || /^[0-9]$/.test(point.text)) return;

        let index = this.makeSequence([], "subscript");

        seq.items[this.cursor.offset - 1] = {
            id: this.newId(),
            type: "indexedVariable",
            variable: point,
            subscript: index
        };

        this.cursor = { seqId: index.id, offset: 0, textNodeId: null, charOffset: null };
        this.changed();
        return;
    }

    if (seq.syntax === "variableNamePart") {
        let info = this.findParent(this.editorAST, seq.id);

        if (!info || !info.parent || info.parent.type !== "variableName" || info.key !== "variable") {
            return;
        }

        let variableName = info.parent;

        if (variableName.subscript) return;

        variableName.subscript = this.makeSequence([], "subscript");

        this.cursor = {
            seqId: variableName.subscript.id,
            offset: 0,
            textNodeId: null,
            charOffset: null
        };

        this.changed();
        return;
    }

    let previous = seq.items[this.cursor.offset - 1];

    if (previous.type !== "variable") return;

    let subscript = this.makeSequence([], "subscript");

    let node = {
        id: this.newId(),
        type: "indexedVariable",
        variable: previous,
        subscript: subscript
    };

    seq.items[this.cursor.offset - 1] = node;

    this.cursor = {
        seqId: subscript.id,
        offset: 0,
        textNodeId: null,
        charOffset: null
    };

    this.changed();
};

MoodleMathKeyboard.prototype.insertPower = function() {
    if (!this.syntaxAllows("power")) return;

    let base = this.takePreviousAsBase();
    if (!base) return;

    let exponent = this.makeSequence([], "expression");

    if (!this.insertIntoSequence({
        id: this.newId(),
        type: "power",
        base: base,
        exponent: exponent
    })) return;

    this.cursor = { seqId: exponent.id, offset: 0, textNodeId: null, charOffset: null };
    this.changed();
};

/* notation: "arrow" (\vec{u}) or "underline" (\underline{u}) - display only */
MoodleMathKeyboard.prototype.insertVector = function(notation) {
    if (!this.syntaxAllows("vector")) return;

    let variable = this.makeSequence([], "variableNamePart");

    let name = {
        id: this.newId(),
        type: "variableName",
        variable: variable,
        subscript: null
    };

    let node = {
        id: this.newId(),
        type: "vector",
        notation: notation === "underline" ? "underline" : "arrow",
        name: name
    };

    this.insertAndEnter(node, variable);
};
MoodleMathKeyboard.prototype.insertConjugate = function() {
    if (!this.syntaxAllows("conjugate")) return;

    let content = this.makeSequence([], "expression");

    let node = {
        id: this.newId(),
        type: "conjugate",
        argument: content
    };

    this.insertAndEnter(node, content);
};

/* ============================================================
   SIMPLE FRACTION
   ============================================================ */
MoodleMathKeyboard.prototype.insertSimpleFraction = function () {
    if (!this.syntaxAllows("simpleFraction")) return;
    if (!this.normalizeCursorToSequence()) return;
    let seq = this.currentSequence();
    if (!seq) return;

    let numerator = this.makeSequence([], "natural");
    let denominator = this.makeSequence([], "natural");
    let previous = null;
    let node;

    if (this.cursor.offset > 0) {
        previous = seq.items[this.cursor.offset - 1];
    }

    if (previous && previous.type === "number" && previous.text.indexOf(".") < 0) {

        seq.items.splice(this.cursor.offset - 1, 1);
        this.cursor.offset -= 1;

        node = {
            id: this.newId(),
            type: "mixedFraction",
            whole: previous,
            numerator: numerator,
            denominator: denominator
        };
    } else {
        node = {
            id: this.newId(),
            type: "simpleFraction",
            numerator: numerator,
            denominator: denominator
        };
    }

    seq.items.splice(this.cursor.offset, 0, node);
    this.cursor.offset += 1;

    this.cursor = {
        seqId: numerator.id,
        offset: 0,
        textNodeId: null,
        charOffset: null
    };

    this.changed();
};
/* ============================================================
   DIVIDE
   ============================================================ */
MoodleMathKeyboard.prototype.insertDivide = function () {
    if (!this.syntaxAllows("divide")) return;
    if (!this.normalizeCursorToSequence()) return;

    let seq = this.currentSequence();
    if (!seq) return;

    let numerator = this.makeSequence([], "expression");
    let denominator = this.makeSequence([], "expression");
    let previous = null;

    if (this.cursor.offset > 0) {
        previous = seq.items[this.cursor.offset - 1];
    }

    if (previous && previous.type !== "operator") {
        seq.items.splice(this.cursor.offset - 1, 1);
        this.cursor.offset -= 1;
        numerator.items.push(previous);
    }

    let node = {
        id: this.newId(),
        type: "fraction",
        numerator: numerator,
        denominator: denominator
    };

    seq.items.splice(this.cursor.offset, 0, node);
    this.cursor.offset += 1;

    if (numerator.items.length > 0) {
        this.cursor = {
            seqId: denominator.id,
            offset: 0,
            textNodeId: null,
            charOffset: null
        };
    } else {
        this.cursor = {
            seqId: numerator.id,
            offset: 0,
            textNodeId: null,
            charOffset: null
        };
    }

    this.changed();
};

/* ============================================================
   FUNCTIONS
   ============================================================ */
MoodleMathKeyboard.prototype.insertFunction = function (name, latexName, inverseBase) {
    if (!this.syntaxAllows("function")) return;

    let argument = this.makeSequence([]);
    this.insertAndEnter({
        id: this.newId(),
        type: "function",
        name: name,
        latexName: latexName,
        inverseBase: inverseBase || null,
        argument: argument
    }, argument);
};
MoodleMathKeyboard.prototype.insertLogWithBase = function () {
    if (this.inNaturalNumberSlot()) return;
    let base = this.makeSequence([]);
    let argument = this.makeSequence([]);
    let node = {
        id: this.newId(),
        type: "logWithBase",
        name: "log",
        base: base,
        argument: argument
    };
    if (!this.insertIntoSequence(node)) return;
    this.cursor = {
        seqId: base.id,
        offset: 0,
        textNodeId: null,
        charOffset: null
    };
    this.changed();
};
MoodleMathKeyboard.prototype.exitIndexedVariableSubscript = function() {
    if (!this.normalizeCursorToSequence()) return false;

    let seq = this.currentSequence();
    if (!seq) return false;

    let slotInfo = this.findParent(this.editorAST, seq.id);
    if (!slotInfo) return false;

    if (slotInfo.parent.type !== "indexedVariable" || slotInfo.key !== "subscript") {
        return false;
    }

    let indexedVariable = slotInfo.parent;

    let parentInfo = this.findParent(this.editorAST, indexedVariable.id);

    if (!parentInfo) return false;

    if (parentInfo.parent.type !== "sequence" || parentInfo.key !== "items") {
        return false;
    }

    this.cursor = {
        seqId: parentInfo.parent.id,
        offset: parentInfo.index + 1,
        textNodeId: null,
        charOffset: null
    };

    return true;
};
/* seq is the name sequence of a vector (AB, u) - not of a named function */
MoodleMathKeyboard.prototype.isVectorNameSequence = function(seq) {
    if (!seq || seq.syntax !== "variableNamePart") return false;

    let info = this.findParent(this.editorAST, seq.id);
    if (!info || info.parent.type !== "variableName" || info.key !== "variable") return false;

    let outer = this.findParent(this.editorAST, info.parent.id);
    return !!outer && outer.parent.type === "vector" && outer.key === "name";
};
/*
 * Cursor in the index of a point of a vector name (the 1 of A_1 in A_1B_2):
 * returns the point (indexedVariable), its position and the name sequence, or null.
 */
MoodleMathKeyboard.prototype.vectorPointIndexContext = function() {
    let seq = this.currentOrContainingSequence();
    if (!seq) return null;

    let slot = this.findParent(this.editorAST, seq.id);
    if (!slot || slot.parent.type !== "indexedVariable" || slot.key !== "subscript") return null;

    let pointInfo = this.findParent(this.editorAST, slot.parent.id);
    if (!pointInfo || pointInfo.parent.type !== "sequence" || !this.isVectorNameSequence(pointInfo.parent)) return null;

    return { point: slot.parent, nameSequence: pointInfo.parent, position: pointInfo.index };
};
/*
 * Typing on after a vector (2026-10-25, the user): in the name of a vector or in the index of one of its points, a
 * key the name cannot take leaves the vector and is applied after it - u⃗ + v⃗, u⃗·v⃗, u⃗ = ... with no →. In a point
 * index + / − stays only as index arithmetic (A_{n+1}, see vectorKeyBelongsOutside). A letter after an index still
 * starts the next point (A_1B); a letter after a full name leaves it (AB⃗·C).
 * Only once the name / index has content, so an empty vector or index is never left behind.
 */
let VECTOR_KEEPS = ["subscript", "decimal", "postfix"];   // ignored in a vector, as before: not applied after it

/* the vector whose name or point index holds the cursor, or null */
MoodleMathKeyboard.prototype.enclosingVector = function() {
    let seq = this.currentOrContainingSequence();
    let id = seq ? seq.id : null;

    while (id) {
        let info = this.findParent(this.editorAST, id);
        if (!info) return null;
        if (info.parent.type === "vector") return info.parent;
        id = info.parent.id;
    }
    return null;
};

/*
 * + / − in a point index belongs after the vector, not in the index, unless it is index arithmetic: the index has a
 * letter and no + / − yet (n+1, 2n−1). A_1 + B⃗ and A_{n+1} + B⃗ leave; a sign at the start of an index stays (A_{−1}).
 */
MoodleMathKeyboard.prototype.vectorKeyBelongsOutside = function(actionType) {
    if (actionType !== "plus" && actionType !== "minus") return false;
    if (!this.vectorPointIndexContext()) return false;

    let items = this.currentOrContainingSequence().items;
    if (!items.some(function (item) { return item.type !== "operator"; })) return false;   // a sign

    let hasOperator = items.some(function (item, i) {
        return item.type === "operator" && i > 0 && items[i - 1].type !== "operator";   // a sign does not count
    });
    let hasLetter = items.some(function (item) { return item.type === "variable"; });
    return hasOperator || !hasLetter;
};

/* moves the cursor right after the enclosing vector; returns true when it moved */
MoodleMathKeyboard.prototype.exitVector = function(actionType) {
    if (VECTOR_KEEPS.indexOf(actionType) >= 0) return false;

    let vector = this.enclosingVector();
    if (!vector) return false;

    let seq = this.currentOrContainingSequence();
    if (!seq.items.some(function (item) { return item.type !== "operator"; })) return false;

    let outer = this.findParent(this.editorAST, vector.id);
    if (!outer || outer.parent.type !== "sequence" || outer.key !== "items") return false;

    this.cursor = { seqId: outer.parent.id, offset: outer.index + 1, textNodeId: null, charOffset: null };
    return true;
};
MoodleMathKeyboard.prototype.insertNamedFunction = function() {
    this.exitIndexedVariableSubscript();

    if (!this.syntaxAllows("namedFunction")) return;
    if (!this.normalizeCursorToSequence()) return;

    let seq = this.currentSequence();
    let candidate = null;

    let nameVariable = this.makeSequence([], "functionName");
    let name = {
        id: this.newId(),
        type: "variableName",
        variable: nameVariable,
        subscript: null
    };

    if (seq && this.cursor.offset > 0) {
        let previous = seq.items[this.cursor.offset - 1];

        candidate = this.getFunctionModifierCandidate(previous);

        if (candidate) {

            if (candidate.nameNode && candidate.nameNode.type === "indexedVariable") {

                name = {
                    id: this.newId(),
                    type: "variableName",
                    variable: this.makeSequence([], "functionName"),
                    subscript: candidate.nameNode.subscript
                };

                name.variable.items.push({
                    id: this.newId(),
                    type: "identifierChar",
                    text: candidate.variable.name
                });

                nameVariable = name.variable;

            } else {

                nameVariable.items.push({
                    id: this.newId(),
                    type: "identifierChar",
                    text: candidate.variable.name
                });
            }

            seq.items.splice(this.cursor.offset - 1, 1);
            this.cursor.offset -= 1;
        }
    }

    let argument = this.makeSequence([], "expression");

    let node = {
        id: this.newId(),
        type: "namedFunction",
        name: name,
        primeOrder: candidate ? candidate.primeOrder : 0,
        inverseFunction: candidate ? candidate.inverseFunction : false,
        superscript: null,
        argument: argument
    };

    if (candidate) {
        this.insertAndEnter(node, argument);

        this.cursor = {
            seqId: argument.id,
            offset: 0,
            textNodeId: null,
            charOffset: null
        };
    } else {
        this.insertAndEnter(node, nameVariable);

        this.cursor = {
            seqId: nameVariable.id,
            offset: 0,
            textNodeId: null,
            charOffset: null
        };
    }

    this.changed();
};
MoodleMathKeyboard.prototype.getFunctionModifierCandidate = function(node) {
    if (!node) return null;

    if (node.type === "variable") {
        return {
            variable: node,
            primeOrder: 0,
            inverseFunction: false
        };
    }
    if (node.type === "indexedVariable") {
        return {
            variable: node.variable,
            nameNode: node,
            primeOrder: 0,
            inverseFunction: false
        };
    }

    if (node.type === "prime" && node.value) {

        if (node.value.type === "variable") {
            return {
                variable: node.value,
                primeOrder: node.order,
                inverseFunction: false
            };
        }

        if (node.value.type === "indexedVariable") {
            return {
                variable: node.value.variable,
                nameNode: node.value,
                primeOrder: node.order,
                inverseFunction: false
            };
        }
    }

    if (node.type === "power" && node.fixedExponent === "-1" && node.base) {

        if (node.base.type === "variable") {
            return {
                variable: node.base,
                primeOrder: 0,
                inverseFunction: true
            };
        }

        if (node.base.type === "indexedVariable") {
            return {
                variable: node.base.variable,
                nameNode: node.base,
                primeOrder: 0,
                inverseFunction: true
            };
        }
    }

    return null;
};

MoodleMathKeyboard.prototype.deleteFunctionNameModifier = function(seq) {
    if (!seq || seq.syntax !== "functionName") return false;
    if (this.cursor.offset !== seq.items.length) return false;

    let info = this.findParent(this.editorAST, seq.id);

    if (!info || !info.parent || info.parent.type !== "namedFunction" || info.key !== "name") {
        return false;
    }

    let fn = info.parent;

    if (fn.inverseFunction) {
        fn.inverseFunction = false;
        this.changed();
        return true;
    }

    if (fn.primeOrder > 0) {
        fn.primeOrder -= 1;
        this.changed();
        return true;
    }

    return false;
};
MoodleMathKeyboard.prototype.applyPrime = function() {
    /* ' is the derivative only - no primed points (A') in a vector name */
    if (this.vectorPointIndexContext() || this.isVectorNameSequence(this.currentSequence())) return;

    this.exitIndexedVariableSubscript();

    let namedFunction = this.getNamedFunctionFromNameSlot();

    if (namedFunction) {
        namedFunction.inverseFunction = false;

        if (namedFunction.primeOrder < 3) {
            namedFunction.primeOrder += 1;
        }

        let nameSequence = namedFunction.name.subscript || namedFunction.name.variable;

        this.cursor = {
            seqId: nameSequence.id,
            offset: nameSequence.items.length,
            textNodeId: null,
            charOffset: null
        };

        this.changed();
        return;
    }

    if (!this.normalizeCursorToSequence()) return;

    let seq = this.currentSequence();
    if (!seq || this.cursor.offset <= 0) return;

    let previous = seq.items[this.cursor.offset - 1];

    if (previous.type === "variable") {
        seq.items[this.cursor.offset - 1] = {
            id: this.newId(),
            type: "prime",
            value: previous,
            order: 1
        };

        this.changed();
        return;
    }

    if (previous.type === "indexedVariable") {
        seq.items[this.cursor.offset - 1] = {
            id: this.newId(),
            type: "prime",
            value: previous,
            order: 1
        };

        this.changed();
        return;
    }

    if (previous.type === "prime") {
        if (previous.order < 3) {
            previous.order += 1;
        }

        this.changed();
        return;
    }

    if (previous.type === "power" &&
        previous.fixedExponent === "-1" &&
        previous.base &&
        previous.base.type === "variable") {

        seq.items[this.cursor.offset - 1] = {
            id: this.newId(),
            type: "prime",
            value: previous.base,
            order: 1
        };

        this.changed();
        return;
    }

    if (previous.type === "namedFunction") {
        previous.inverseFunction = false;

        if (previous.primeOrder < 3) {
            previous.primeOrder += 1;
        }

        this.changed();
        return;
    }
};


/* ============================================================
   STRUCTURES
   ============================================================ */
MoodleMathKeyboard.prototype.insertAbsolute = function () {
    if (!this.syntaxAllows("absolute")) return;
    let content = this.makeSequence([]);
    this.insertAndEnter({
        id: this.newId(),
        type: "absolute",
        argument: content
    }, content);
};
MoodleMathKeyboard.prototype.insertIntegral = function () {
    if (!this.syntaxAllows("integral")) return;
    let lower = this.makeSequence([]);
    let upper = this.makeSequence([]);
    let integrand = this.makeSequence([]);
    let variable;
    if (this.config.fixedCalculusVariable) {
        variable = this.makeSequence([
            {
                id: this.newId(),
                type: "variable",
                name: this.config.fixedCalculusVariable
            }
        ], "variableOnly");
    } else {
        variable = this.makeSequence([], "variableOnly");
    }
    this.insertAndEnter({
        id: this.newId(),
        type: "integral",
        lower: lower,
        upper: upper,
        integrand: integrand,
        variable: variable
    }, lower);
};
/*
 * Evaluation between bounds: F(x)|_a^b. lower/upper have the same meaning as
 * the integral bounds. After an operand the operand becomes the base (x|_1^2
 * means (x)|_1^2; typed parentheses are kept as the base). Where an expression
 * is expected (empty, after an operator) an empty (□) base is created.
 */
MoodleMathKeyboard.prototype.insertEvaluation = function () {
    if (!this.config.structures.evaluation) return;      // also blocks the "|" physical key
    if (!this.syntaxAllows("evaluation")) return;

    let base = this.takePreviousAsBase();
    let groupContent = null;

    if (!base) {
        groupContent = this.makeSequence([], "parenthesesContent");
        base = { id: this.newId(), type: "group", content: groupContent };
    }

    let lower = this.makeSequence([]);
    let upper = this.makeSequence([]);

    this.insertAndEnter({
        id: this.newId(),
        type: "evaluation",
        base: base,
        lower: lower,
        upper: upper
    }, groupContent || lower);
};
MoodleMathKeyboard.prototype.insertIndexedOperator = function (kind) {
    if (!this.syntaxAllows(kind)) return;

    let indexVariable = this.makeSequence([], "variableOnly");
    let start = this.makeSequence([]);
    let end = this.makeSequence([]);
    let body = this.makeSequence([]);
    this.insertAndEnter({
        id: this.newId(),
        type: "indexedOperator",
        operator: kind,
        indexVariable: indexVariable,
        start: start,
        end: end,
        body: body
    }, indexVariable);
};
MoodleMathKeyboard.prototype.insertLimit = function () {
    if (!this.syntaxAllows("limit")) return;

    let variable = this.makeSequence([], "variableOnly");
    let target = this.makeSequence([], "limitTarget");
    let direction = this.makeSequence([], "limitDirection");
    let body = this.makeSequence([], "expression");

    this.insertAndEnter({
        id: this.newId(),
        type: "limit",
        variable: variable,
        target: target,
        direction: direction,
        body: body
    }, variable);
};
MoodleMathKeyboard.prototype.insertDerivative = function(kind) {
    if (!this.syntaxAllows("derivative")) return;

    let existing = this.getActiveDerivative(kind);

    if (existing) {
        existing.order += 1;
        this.changed();
        return;
    }

    let variable;
    if (kind == "ordinary" &&  this.config.fixedCalculusVariable) {
        variable = this.makeSequence([
            {
                id: this.newId(),
                type: "variable",
                name: this.config.fixedCalculusVariable
            }
        ], "variableOnly");
    } else {
        variable = this.makeSequence([], "variableOnly");
    }
    let expression = this.makeSequence([], "expression");

    let node = {
        id: this.newId(),
        type: "derivative",
        kind: kind,
        order: 1,
        variable: variable,
        expression: expression
    };

    if (kind == "ordinary" && this.config.fixedCalculusVariable) {
        this.insertAndEnter(node, expression);
    } else {
        this.insertAndEnter(node, variable);
    }

};

MoodleMathKeyboard.prototype.getActiveDerivative = function(kind) {
    let seq = this.currentSequence();

    if (seq) {
        let info = this.findParent(this.editorAST, seq.id);

        if (info &&
            info.parent &&
            info.parent.type === "derivative" &&
            info.parent.kind === kind &&
            info.key === "expression") {
            return info.parent;
        }
    }

    if (this.cursor.textNodeId !== null) {
        let node = this.findNode(this.editorAST, this.cursor.textNodeId);
        let info = node ? this.findParent(this.editorAST, node.id) : null;

        while (info) {
            if (info.parent.type === "derivative" && info.parent.kind === kind) return info.parent;
            info = this.findParent(this.editorAST, info.parent.id);
        }
    }

    seq = this.currentSequence();

    if (seq && this.cursor.offset > 0) {
        let previous = seq.items[this.cursor.offset - 1];
        if (previous.type === "derivative" && previous.kind === kind) return previous;
    }

    return null;
};
MoodleMathKeyboard.prototype.insertScientific = function () {
    if (!this.syntaxAllows("scientific")) return;
    if (!this.normalizeCursorToSequence()) return;

    let seq = this.currentSequence();
    if (!seq) return;

    let coefficient = null;
    let coefficientFromPrevious = false;

    if (this.cursor.offset > 0) {
        let previous = seq.items[this.cursor.offset - 1];

        if (previous.type === "number") {
            coefficient = previous;
            coefficientFromPrevious = true;

            seq.items.splice(this.cursor.offset - 1, 1);
            this.cursor.offset -= 1;
        }
    }

    if (!coefficient) {
        coefficient = this.makeNumber("1");
    }

    let exponent = this.makeSequence([], "signedInteger");
    this.insertAndEnter({
        id: this.newId(),
        type: "scientific",
        coefficient: coefficient,
        coefficientFromPrevious: coefficientFromPrevious,
        exponent: exponent
    }, exponent);
};

/* ============================================================
   EQUALS
   ============================================================ */
MoodleMathKeyboard.prototype.cursorAtRootElement = function () {
    let i;
    if (this.cursor.textNodeId !== null) return false;
    for (i = 0; i < this.editorAST.elements.length; i += 1) {
        if (this.editorAST.elements[i].id === this.cursor.seqId) return true;
    }
    return false;
};
MoodleMathKeyboard.prototype.insertEquals = function () {
    if (!this.config.enableEquals) return;
    if (!this.normalizeCursorToSequence()) return;
    let saved = this.cursor;
    if (this.exitVector("equals") && !this.cursorAtRootElement()) this.cursor = saved;   // u⃗ = ...
    if (!this.cursorAtRootElement()) return;
    let i;
    for (i = 0; i < this.editorAST.elements.length; i += 1) {
        if (this.editorAST.elements[i].id === this.cursor.seqId) {
            /*
             * "=" splits the side at the cursor (2026-10-24): what follows the cursor becomes the new right side.
             * x ± 2 with the cursor after x, then "=": x = ±2 (it appended an empty side after x ± 2 before).
             */
            let rest = this.editorAST.elements[i].items.splice(this.cursor.offset);
            let newSeq = this.makeSequence(rest);
            this.editorAST.elements.splice(i + 1, 0, newSeq);
            this.cursor = {
                seqId: newSeq.id,
                offset: 0,
                textNodeId: null,
                charOffset: null
            };
            this.changed();
            return;
        }
    }
};
/* ============================================================
   POSTFIX
   ============================================================ */
MoodleMathKeyboard.prototype.wrapPreviousPostfix = function (kind) {
    if (!this.normalizeCursorToSequence()) return;

    let seq = this.currentSequence();
    if (!seq || this.cursor.offset <= 0) return;

    let previous = seq.items[this.cursor.offset - 1];

    if (kind === "factorial" && previous.type !== "number" && previous.type !== "variable") {
        return;
    }

    seq.items[this.cursor.offset - 1] = {
        id: this.newId(),
        type: kind,
        value: previous
    };

    this.changed();
};
/* ============================================================
   DELETE / CLEAR
   ============================================================ */
MoodleMathKeyboard.prototype.deletePreviousChainSeparator = function () {
    if (this.cursor.textNodeId !== null) return false;

    let i;

    for (i = 0; i < this.editorAST.elements.length; i += 1) {
        if (this.editorAST.elements[i].id !== this.cursor.seqId) continue;

        if (i === 0) return false;

        let current = this.editorAST.elements[i];

        if (current.items.length !== 0 || this.cursor.offset !== 0) {
            return false;
        }

        this.editorAST.elements.splice(i, 1);

        let previous = this.editorAST.elements[i - 1];

        this.cursor = {
            seqId: previous.id,
            offset: previous.items.length,
            textNodeId: null,
            charOffset: null
        };

        this.changed();
        return true;
    }

    return false;
};
MoodleMathKeyboard.prototype.deleteFunctionModifierFromPrevious = function() {
    if (!this.normalizeCursorToSequence()) return false;

    let seq = this.currentSequence();
    if (!seq || this.cursor.offset <= 0) return false;

    let previous = seq.items[this.cursor.offset - 1];

    if (previous.type === "namedFunction") {
        if (previous.inverseFunction) {
            previous.inverseFunction = false;
            this.changed();
            return true;
        }

        if (previous.primeOrder > 0) {
            previous.primeOrder -= 1;
            this.changed();
            return true;
        }
    }

    if (previous.type === "prime") {
        if (previous.order > 1) {
            previous.order -= 1;
        } else {
            seq.items[this.cursor.offset - 1] = previous.value;
        }

        this.changed();
        return true;
    }

    return false;
};
MoodleMathKeyboard.prototype.deleteLeft = function () {
    let node;
    let parentInfo;
    let seq;
    if (this.cursor.textNodeId !== null) {
        node = this.findNode(this.editorAST, this.cursor.textNodeId);
        if (node && node.type === "number" && this.cursor.charOffset > 0) {
            node.text =
                node.text.substring(0, this.cursor.charOffset - 1) + node.text.substring(this.cursor.charOffset);
            this.cursor.charOffset -= 1;
            if (node.text.length === 0) {
                parentInfo = this.findParent(this.editorAST, node.id);
                if (parentInfo && parentInfo.parent.type === "sequence") {
                    parentInfo.parent.items.splice(parentInfo.index, 1);
                    this.cursor = {
                        seqId: parentInfo.parent.id,
                        offset: parentInfo.index,
                        textNodeId: null,
                        charOffset: null
                    };
                }
            }
            this.changed();
            return;
        }
    }
    if (!this.normalizeCursorToSequence()) {
        this.moveCursor(-1);
        return;
    }
    seq = this.currentSequence();

    let functionContext = this.getNamedFunctionCursorContext();

    if (functionContext && functionContext.state === "AFTER_NAME") {

        let namedFunction = functionContext.functionNode;

        if (namedFunction.inverseFunction) {
            namedFunction.inverseFunction = false;
            this.changed();
            return;
        }

        if (namedFunction.primeOrder > 0) {
            namedFunction.primeOrder -= 1;
            this.changed();
            return;
        }
    }


    if (seq && this.deleteFunctionNameModifier(seq)) {
        return;
    }

    if (seq && this.cursor.offset > 0) {
        let previous = seq.items[this.cursor.offset - 1];

        if (previous.type === "power" && previous.fixedExponent) {
            seq.items[this.cursor.offset - 1] = previous.base;
            this.changed();
            return;
        }

        // >>>>>
        if (previous.type === "derivative" && previous.order > 1) {
            previous.order -= 1;
            this.changed();
            return;
        }
        // <<<<
        seq.items.splice(this.cursor.offset - 1, 1);
        this.cursor.offset -= 1;
        this.changed();
        return;
    }

    if (seq && this.cursor.offset > 0) {
        if (this.deleteFunctionModifierFromPrevious()) return;

        seq.items.splice(this.cursor.offset - 1, 1);
        this.cursor.offset -= 1;
        this.changed();
        return;
    }

    if (seq && this.cursor.offset > 0) {
        seq.items.splice(this.cursor.offset - 1, 1);
        this.cursor.offset -= 1;
        this.changed();
        return;
    }

    if (seq && seq.items.length === 0 && this.cursor.offset === 0) {
        if (this.deleteEmptyParentStructure(seq)) return;
        if (this.deletePreviousChainSeparator()) return;
    }

    this.moveCursor(-1);
};
MoodleMathKeyboard.prototype.advanceIfNeeded = function() {
    let seq = this.currentSequence();
    if (!seq) return false;

    let rule = SYNTAX_RULES[seq.syntax];
    if (!rule) return false;

    if (rule.autoAdvance) {
        this.moveCursor(1);
        return true;
    }

    if (rule.autoAdvanceWhenFull && rule.maxItems && seq.items.length >= rule.maxItems) {
        this.moveCursor(1);
        return true;
    }

    return false;
};

MoodleMathKeyboard.prototype.deleteEmptyParentStructure = function (seq) {
    let slotInfo = this.findParent(this.editorAST, seq.id);
    if (!slotInfo) return false;

    let structure = slotInfo.parent;
    if (structure.type === "derivative" && slotInfo.key === "expression" && structure.order > 1) {
        structure.order -= 1;
        this.changed();
        return true;
    }
    if (structure.type === "derivative" && slotInfo.key === "variable") { return this.deleteStructureNode(structure);}
    if (structure.type === "derivative" && slotInfo.key === "expression") {

        if (structure.kind == "ordinary" && this.config.fixedCalculusVariable) { return this.deleteStructureNode(structure); }

        this.cursor = { seqId: structure.variable.id, offset: structure.variable.items.length, textNodeId: null, charOffset: null };
        this.render();
        return true;
    }
    if (structure.type === "evaluation" && slotInfo.key === "lower") {
        if (this.isEmptyGroup(structure.base)) return this.deleteStructureNode(structure);
        return this.deleteStructureNodeKeepBase(structure);
    }
    if (structure.type === "group") {
        let groupParent = this.findParent(this.editorAST, structure.id);

        /* the empty (□) base created with the evaluation bar: remove the whole structure */
        if (groupParent && groupParent.parent.type === "evaluation" && groupParent.key === "base") {
            return this.deleteStructureNode(groupParent.parent);
        }
        return this.deleteStructureNode(structure);
    }
    if (structure.type === "function" && slotInfo.key === "argument") return this.deleteStructureNode(structure);
    if (structure.type === "namedFunction" && slotInfo.key === "argument") return this.deleteStructureNode(structure);
    if (structure.type === "nthRoot" && slotInfo.key === "index") return this.deleteStructureNode(structure);

    if (structure.type === "integral" && slotInfo.key === "lower") return this.deleteStructureNode(structure);
    if (structure.type === "indexedOperator" && slotInfo.key === "indexVariable") return this.deleteStructureNode(structure);
    if (structure.type === "limit" && slotInfo.key === "variable") return this.deleteStructureNode(structure);
    if (structure.type === "set" && slotInfo.key === "content") {
        return this.deleteStructureNode(structure);
    }
    if (structure.type === "sqrt" && slotInfo.key === "argument") {
        return this.deleteStructureNode(structure);
    }
    if (structure.type === "variableName" && slotInfo.key === "variable" && seq.items.length === 0) {

        let parentInfo = this.findParent(this.editorAST, structure.id);

        if (parentInfo &&
            parentInfo.key === "name" &&
            (parentInfo.parent.type === "vector" ||
            parentInfo.parent.type === "namedFunction")) {

            return this.deleteStructureNode( parentInfo.parent );
        }
    }
    if (structure.type === "indexedVariable" && slotInfo.key === "subscript") {

        let parentInfo = this.findParent(this.editorAST, structure.id);
        if (!parentInfo) return false;

        if (parentInfo.parent.type !== "sequence" || parentInfo.key !== "items") {
            return false;
        }

        parentInfo.parent.items[parentInfo.index] = structure.variable;

        this.cursor = {
            seqId: parentInfo.parent.id,
            offset: parentInfo.index + 1,
            textNodeId: null,
            charOffset: null
        };

        this.changed();
        return true;
    }
    if (structure.type === "fraction" && slotInfo.key === "numerator") {
        return this.deleteStructureNode(structure);
    }
    if (structure.type === "simpleFraction" && slotInfo.key === "numerator") {
        return this.deleteStructureNode(structure);
    }
    if (structure.type === "mixedFraction" && slotInfo.key === "numerator") {

        let parentInfo = this.findParent(this.editorAST, structure.id);
        if (!parentInfo) return false;

        if (parentInfo.parent.type !== "sequence" || parentInfo.key !== "items") {
            return false;
        }

        parentInfo.parent.items[parentInfo.index] = structure.whole;

        this.cursor = {
            seqId: parentInfo.parent.id,
            offset: parentInfo.index + 1,
            textNodeId: null,
            charOffset: null
        };

        this.changed();
        return true;
    }
    if (structure.type === "power" && slotInfo.key === "exponent" && !structure.fixedExponent) {
        return this.deleteStructureNodeKeepBase(structure);
    }
    if (structure.type === "conjugate" && slotInfo.key === "argument") {
        return this.deleteStructureNode(structure);
    }
    if (structure.type === "function" && slotInfo.key === "argument") {
        return this.deleteStructureNode(structure);
    }

    if (structure.type === "namedFunction" && slotInfo.key === "argument") {
        return this.deleteStructureNode(structure);
    }

    if (structure.type === "logWithBase") {
        if (slotInfo.key === "base") {
            return this.deleteStructureNode(structure);
        }

        if (slotInfo.key === "argument") {
            this.cursor = {
                seqId: structure.base.id,
                offset: structure.base.items.length,
                textNodeId: null,
                charOffset: null
            };

            this.changed();
            return true;
        }
    }
    if (structure.type === "variableName" && slotInfo.key === "variable" && seq.items.length === 0) {

        let parentInfo = this.findParent(this.editorAST, structure.id);

        if (parentInfo && parentInfo.parent.type === "vector" && parentInfo.key === "name") {

            return this.deleteStructureNode(parentInfo.parent);
        }
    }
    if (structure.type === "scientific" && slotInfo.key === "exponent") {

        let parentInfo = this.findParent(this.editorAST, structure.id);

        if (!parentInfo) return false;

        if (parentInfo.parent.type !== "sequence" || parentInfo.key !== "items") {
            return false;
        }

        if (structure.coefficientFromPrevious) {
            parentInfo.parent.items[parentInfo.index] = structure.coefficient;

            this.cursor = {
                seqId: parentInfo.parent.id,
                offset: parentInfo.index + 1,
                textNodeId: null,
                charOffset: null
            };
        } else {
            parentInfo.parent.items.splice(parentInfo.index, 1);

            this.cursor = {
                seqId: parentInfo.parent.id,
                offset: parentInfo.index,
                textNodeId: null,
                charOffset: null
            };
        }

        this.changed();
        return true;
    }

    return false;
};
MoodleMathKeyboard.prototype.deleteStructureNodeKeepBase = function(structure) {
    let parentInfo = this.findParent(this.editorAST, structure.id);
    if (!parentInfo || !parentInfo.parent || parentInfo.parent.type !== "sequence") return false;

    parentInfo.parent.items[parentInfo.index] = structure.base;
    this.cursor = { seqId: parentInfo.parent.id, offset: parentInfo.index + 1, textNodeId: null, charOffset: null };
    this.changed();
    return true;
};
MoodleMathKeyboard.prototype.isEmptyGroup = function(node) {
    return !!node && node.type === "group" && node.content.items.length === 0;
};
MoodleMathKeyboard.prototype.deleteStructureNode = function (node) {
    let parentInfo = this.findParent(this.editorAST, node.id);
    if (!parentInfo) return false;

    if (parentInfo.parent.type !== "sequence" || parentInfo.key !== "items") {
        return false;
    }

    parentInfo.parent.items.splice(parentInfo.index, 1);

    this.cursor = {
        seqId: parentInfo.parent.id,
        offset: parentInfo.index,
        textNodeId: null,
        charOffset: null
    };

    this.changed();

    return true;
};
MoodleMathKeyboard.prototype.getNamedFunctionCursorContext = function() {
    let seq = this.currentSequence();

    if (!seq) return null;

    let info = this.findParent(this.editorAST, seq.id);

    if (!info || !info.parent) {
        return null;
    }

    /*
     * Cursor in the argument.
     */
    if (info.parent.type === "namedFunction" && info.key === "argument") {

        return {
            functionNode: info.parent,
            state: "ARGUMENT",
            sequence: seq
        };
    }

    /*
     * Cursor must otherwise be inside variableName.
     */
    if (info.parent.type !== "variableName") {
        return null;
    }

    let variableName = info.parent;

    let functionInfo = this.findParent(this.editorAST, variableName.id);

    if (!functionInfo ||
        !functionInfo.parent ||
        functionInfo.parent.type !== "namedFunction" ||
        functionInfo.key !== "name") {

        return null;
    }

    let functionNode = functionInfo.parent;

    /*
     * Base function-name sequence.
     */
    if (info.key === "variable") {

        if (seq.items.length === 0) {
            return {
                functionNode: functionNode,
                state: "EMPTY_NAME",
                sequence: seq
            };
        }

        /*
         * It is AFTER_NAME only when this is the
         * final sequence of the complete name.
         *
         * If a subscript exists, the end of the base
         * name is NOT the end of the complete name.
         */
        if (!variableName.subscript &&
            this.cursor.offset === seq.items.length &&
            (functionNode.primeOrder > 0 ||
             functionNode.inverseFunction)) {

            return {
                functionNode: functionNode,
                state: "AFTER_NAME",
                sequence: seq
            };
        }

        return {
            functionNode: functionNode,
            state: "FUNCTION_NAME",
            sequence: seq
        };
    }

    /*
     * Subscript sequence.
     */
    if (info.key === "subscript") {

        if (this.cursor.offset === seq.items.length && (functionNode.primeOrder > 0 || functionNode.inverseFunction)) {

            return {
                functionNode: functionNode,
                state: "AFTER_NAME",
                sequence: seq
            };
        }

        return {
            functionNode: functionNode,
            state: "SUBSCRIPT",
            sequence: seq
        };
    }

    return null;
};
/* AC: the answer and its unit (2026-10-23) */
MoodleMathKeyboard.prototype.clearAll = function () {
    this.unitValue = "";
    this.unitScale = 1;
    this.editorAST = this.makeChain();
    this.cursor = {
        seqId: this.editorAST.elements[0].id,
        offset: 0,
        textNodeId: null,
        charOffset: null
    };
    this.changed();
};
/* ============================================================
   LATEX RENDERER
   ============================================================ */
MoodleMathKeyboard.prototype.cursorMarkerLatex = function () {
    return "\\cssId{" + this.cursorMarkerId + "}{|}";
};

MoodleMathKeyboard.prototype.renderWhenMathJaxReady = function () {
    let self = this;

    if (window.MathJax && window.MathJax.typesetPromise) {
        this.render();
        return;
    }

    setTimeout(function () {
        self.renderWhenMathJaxReady();
    }, 20);
};

/* noProbe: the probe of this place is drawn elsewhere (right of an implicit · - see renderSequence) */
MoodleMathKeyboard.prototype.cursorLatexForSequence = function (seq, offset, noProbe) {
    let out = "";
    if (this.cursor.textNodeId === null && this.cursor.seqId === seq.id && this.cursor.offset === offset) {
        out = this.cursorMarkerLatex();
    }
    if (this.probes && !noProbe) {
        out += this.probeMarkerLatex({ seqId: seq.id, offset: offset, textNodeId: null, charOffset: null });
    }
    return out;
};
/*
 * CLICK TO PLACE THE CURSOR (4.3.0). While this.probes is a list, the renderer marks every cursor place with a probe:
 * a thin bar of the cursor's height, of no width (\rlap - the layout stays as drawn), whose id is its index in
 * this.probes. placeCursorAt draws that LaTeX in a hidden copy of the display and takes the probe nearest the click.
 * A \rule, not a "|": the ink of "|" is 2-3px right of the place.
 */
MoodleMathKeyboard.prototype.probeMarkerLatex = function (place) {
    this.probes.push(place);
    return "\\rlap{\\cssId{" + this.cursorMarkerId + "P" + (this.probes.length - 1) + "}{\\rule[-0.25em]{0.02em}{1em}}}";
};
/* a number in the editing view: the cursor and the probes between its digits */
MoodleMathKeyboard.prototype.numberEditingLatex = function (item) {
    let out = "";
    let k;
    for (k = 0; k <= item.text.length; k += 1) {
        if (this.cursor.textNodeId === item.id && this.cursor.charOffset === k) out += this.cursorMarkerLatex();
        if (this.probes && k > 0 && k < item.text.length) {
            out += this.probeMarkerLatex({ seqId: null, offset: null, textNodeId: item.id, charOffset: k });
        }
        out += item.text.charAt(k);
    }
    return out;
};
/* is an implicit · drawn between items i - 1 and i of seq */
MoodleMathKeyboard.prototype.implicitDotBefore = function (seq, i) {
    let rule = SYNTAX_RULES[seq.syntax];
    return i > 0 && i < seq.items.length && !!this.config.showImplicitMultiply && !!rule && !!rule.implicitMultiply &&
        this.editorNodesImplicitlyMultiply(seq.items[i - 1], seq.items[i]);
};

MoodleMathKeyboard.prototype.renderSequence = function(seq, editing, suppressCursor = false) {
    let out = "";
    let i;

    if (seq.items.length === 0) {
        if (!suppressCursor && editing) {
            out += this.cursorLatexForSequence(seq, 0);

            if (!this.isRootSequence(seq)) {
                out += this.placeholderLatex(seq);
                /* a click anywhere on the □ goes into it: a probe on both sides */
                if (this.probes) out += this.probeMarkerLatex({ seqId: seq.id, offset: 0, textNodeId: null, charOffset: null });
            }
        }

        return out;
    }

    /* the cursor only in the editing view - never in getLatex() (the answer) */
    if (!suppressCursor && editing) {
        out += this.cursorLatexForSequence(seq, 0);
    }

    for (i = 0; i < seq.items.length; i += 1) {
        let probing = !!this.probes && !suppressCursor && editing;

        if (this.implicitDotBefore(seq, i)) {
            out += "\\cdot ";
            /*
             * x³·y: the place between the factors is probed right of the ·, not left of it - a click left of the ·
             * finds the end of x³ (in the exponent), a click right of it finds the place before y.
             */
            if (probing) out += this.probeMarkerLatex({ seqId: seq.id, offset: i, textNodeId: null, charOffset: null });
        }

        let item = seq.items[i];

        if (!suppressCursor && editing && item.type === "number" && (this.probes || this.cursor.textNodeId === item.id)) {
            out += this.numberEditingLatex(item);
        } else {
            out += this.renderNode(item, editing);
        }

        if (!suppressCursor && editing) {
            out += this.cursorLatexForSequence(seq, i + 1, this.implicitDotBefore(seq, i + 1));
        }
    }

    return out;
};
MoodleMathKeyboard.prototype.ensurePlaceholderTooltip = function() {
    if (this.placeholderTooltip) return;

    let tooltip = document.createElement("div");

    tooltip.style.position = "fixed";
    tooltip.style.display = "none";
    tooltip.style.padding = "4px 7px";
    tooltip.style.background = "#222";
    tooltip.style.color = "#fff";
    tooltip.style.borderRadius = "4px";
    tooltip.style.fontSize = "13px";
    tooltip.style.whiteSpace = "nowrap";
    tooltip.style.zIndex = "999999";
    tooltip.style.pointerEvents = "none";

    document.body.appendChild(tooltip);

    this.placeholderTooltip = tooltip;
};


MoodleMathKeyboard.prototype.showPlaceholderTooltip = function(marker, text) {
    this.ensurePlaceholderTooltip();

    let rect = marker.getBoundingClientRect();
    let tooltip = this.placeholderTooltip;

    tooltip.textContent = text;
    tooltip.style.display = "block";

    let tooltipRect = tooltip.getBoundingClientRect();

    let left = rect.left + rect.width / 2 - tooltipRect.width / 2;

    let top = rect.top - tooltipRect.height - 6;

    if (left < 4) {
        left = 4;
    }

    if (left + tooltipRect.width > window.innerWidth - 4) {
        left = window.innerWidth - tooltipRect.width - 4;
    }

    if (top < 4) {
        top = rect.bottom + 6;
    }

    tooltip.style.left = left + "px";
    tooltip.style.top = top + "px";
};


MoodleMathKeyboard.prototype.hidePlaceholderTooltip = function() {
    if (!this.placeholderTooltip) return;

    this.placeholderTooltip.style.display = "none";
};

MoodleMathKeyboard.prototype.installPlaceholderTooltips = function() {
    if (!this.config.placeholderTooltips) return;

    let self = this;

    function walk(node) {
        if (!node) return;

        if (node.type === "sequence") {
            if (node.items.length === 0 && !self.isRootSequence(node)) {

                let info = self.getPlaceholderInfo(node);

                if (info) {
                    let id = self.cursorMarkerId + "Placeholder" + node.id;

                    let marker = document.getElementById(id);

        if (marker) {
            let language = self.config.language || "en";
            let role = PLACEHOLDER_TEXT[language][info.placeholderId] || "";
            let type = PLACEHOLDER_VALUE_TEXT[language][info.placeholderId] || "";

            let text = role;

            if (role && type) {
                text += ": " + type;
            } else if (!role) {
                text = type;
            }

            let square = marker.previousElementSibling;

            if (text && square) {
                let box = square.getBBox();

                let hitRect = document.createElementNS("http://www.w3.org/2000/svg", "rect");

                hitRect.setAttribute("x", box.x);
                hitRect.setAttribute("y", box.y);
                hitRect.setAttribute("width", box.width);
                hitRect.setAttribute("height", box.height);

                hitRect.setAttribute("fill", "transparent");
                hitRect.setAttribute("pointer-events", "all");

                hitRect.style.cursor = "help";

                square.appendChild(hitRect);

                hitRect.addEventListener(
                    "mouseenter",
                    function() {
                        self.showPlaceholderTooltip(square, text);
                    }
                );

                hitRect.addEventListener(
                    "mouseleave",
                    function() {
                        self.hidePlaceholderTooltip();
                    }
                );
            }
        }
                }
            }
        }

        self.forEachChild(node, function(child) {
            walk(child);
        });
    }

    walk(this.editorAST);
};
MoodleMathKeyboard.prototype.isRootSequence = function (seq) {
    let i;

    for (i = 0; i < this.editorAST.elements.length; i += 1) {
        if (this.editorAST.elements[i].id === seq.id) return true;
    }

    return false;
};

MoodleMathKeyboard.prototype.multiplyLatex = function () {
    return this.config.multiplicationSymbol === "times" ? "\\times " : "\\cdot ";
};
/*
 * and / or as the student sees them (config.logicNotation, 2026-10-23): "symbols" ∧ ∨ (default), "english" AND OR,
 * "language" the words in the keyboard's language (and/or, וגם/או, و/أو). Display only: the tree is and / or always.
 */
let LOGIC_WORDS = {
    en: { and: "and", or: "or" },
    he: { and: "וגם", or: "או" },
    ar: { and: "و", or: "أو" }
};
MoodleMathKeyboard.prototype.logicLatex = function (op) {
    let notation = this.config.logicNotation || "symbols";
    if (notation === "english") return "\\;\\text{" + (op === "and" ? "AND" : "OR") + "}\\;";
    if (notation === "language") {
        let words = LOGIC_WORDS[this.config.language] || LOGIC_WORDS.en;
        let word = words[op];
        /*
         * MathJax draws the letters of \text one by one from left to right (no bidi): a Hebrew / Arabic word is given
         * in reverse so it shows the right way (או, not וא). Holds wherever the LaTeX is drawn by MathJax.
         */
        if (this.config.language === "he" || this.config.language === "ar") word = Array.from(word).reverse().join("");
        return "\\;\\text{" + word + "}\\;";
    }
    return op === "and" ? "\\land " : "\\lor ";
};
MoodleMathKeyboard.prototype.renderNode = function(node, editing) {
    if (!node) return "";

    let def = this.getNodeDefinition(node);

    if (!def) return "";

    if (def.renderText !== undefined) {
        return def.renderText;
    }

    if (def.renderProperty) {
        return node[def.renderProperty] || "";
    }

    if (typeof def.render === "function") {
        return def.render(this, node, editing);
    }

    if (typeof def.render === "string") {
        return this.renderFromDefinition(node, editing, def);
    }

    return "";
};

MoodleMathKeyboard.prototype.renderDerivative = function(node, editing) {
    let variable = this.renderSequence(node.variable, editing);
    let expression = this.renderSequence(node.expression, editing);
    let order = node.order || 1;
    let exponent = order > 1 ? "^{" + order + "}" : "";
    let d = node.kind === "partial" ? "\\partial " : "d";

    if (this.isSingleVariableSequence(node.expression)) {
        return "\\frac{" + d + exponent + expression + "}{" + d + variable + exponent + "}";
    }

    return "\\frac{" + d + exponent + "}{" + d + variable + exponent + "}" + expression;
};
MoodleMathKeyboard.prototype.isSingleVariableSequence = function(seq) {
    return !!seq && seq.items.length === 1 && seq.items[0].type === "variable";
};
MoodleMathKeyboard.prototype.getLatex = function () {
    let parts = [];
    let i;
    for (i = 0; i < this.editorAST.elements.length; i += 1) {
        parts.push(this.renderSequence(this.editorAST.elements[i], false));
    }
    return parts.join("=");
};
MoodleMathKeyboard.prototype.getEditingLatex = function () {
    let parts = [];
    let i;
    for (i = 0; i < this.editorAST.elements.length; i += 1) {
        parts.push(this.renderSequence(this.editorAST.elements[i], true));
    }
    return parts.join("=");
};
/* ============================================================
   SEMANTIC AST
   ============================================================ */

MoodleMathKeyboard.prototype.semanticFromDefinition = function(node, def) {
    let semanticDef = def.semantic;
    let result = {};
    let key;

    if (semanticDef.typeFromProperty) {
        result.type = node[semanticDef.typeFromProperty];
    } else {
        result.type = semanticDef.type || node.type;
    }

    if (semanticDef.values) {
        for (key in semanticDef.values) {
            if (!semanticDef.values.hasOwnProperty(key)) continue;

            result[key] = semanticDef.values[key];
        }
    }

    if (semanticDef.copy) {
        for (key in semanticDef.copy) {
            if (!semanticDef.copy.hasOwnProperty(key)) continue;

            result[key] = node[semanticDef.copy[key]];
        }
    }

    if (semanticDef.latexIfDifferent && node.latex && node.latex !== node.name) result.latex = node.latex;

    if (!def.children) return result;

    for (key in def.children) {
        if (!def.children.hasOwnProperty(key)) continue;

        let childDef = def.children[key];

        if (!childDef.convertAs) continue;

        let value = node[key];

        if (childDef.convertAs === "sequence") {
            result[key] = value ? this.semanticSequence(value) : null;

        } else if (childDef.convertAs === "node") {
            result[key] = value ? this.semanticNode(value) : null;

        } else if (childDef.convertAs === "value") {
            result[key] = value;
        }
    }

    return result;
};

MoodleMathKeyboard.prototype.semanticNode = function (node) {
    if (!node) return null;

    let def = this.getNodeDefinition(node);

    let result;

    if (def && typeof def.semantic === "function") {
        result = def.semantic(this, node);
    } else if (def && def.semantic) {
        result = this.semanticFromDefinition(node, def);
    } else {
        result = { type: node.type };
    }

    /* src: editor node ids, for highlighting (a group passes its content through, keeping the content's src) */
    if (result && !result.src && node.id !== undefined) {
        result.src = [node.id];
    }

    return result;
};

/* ============================================================
   SEMANTIC TREE OF A SEQUENCE (operator precedence)

   A sequence is a flat list of operands and operators. It is parsed into a
   tree whose operations take any number of operands:
       7+x+3y   ->  (+, 7, x, (*, 3, y))
       a-b      ->  (+, a, (neg, b))        -ab  ->  (neg, (*, a, b))
       a±b      ->  (plusMinus, a, b)       ±a   ->  (plusMinus, a)
       3<x<5    ->  (and, (less, 3, x), (less, x, 5))
       a,b      ->  list (a group with commas is a tuple, a set lists its elements)
   Loosest first: comma, implies, or, and, relations, + - ± (binary),
   * (explicit and implicit are the same), unary + - ±, operands.
   A missing operand ("x+", "+") is {type: "missing"}.
   ============================================================ */
let SEMANTIC_OPERATOR_LEVEL = {
    implies: "implies",
    or: "or",
    and: "and",
    "+": "additive",
    "-": "additive",
    plusMinus: "additive",
    minusPlus: "additive",
    "*": "multiplicative"
};

MoodleMathKeyboard.prototype.semanticOperatorLevel = function(op) {
    /* everything else (<, ≤, ≠, ∈, ≈, ∥ ...) is a relation */
    return SEMANTIC_OPERATOR_LEVEL[op] || "relation";
};

MoodleMathKeyboard.prototype.semanticSequence = function(seq) {
    let tokens = [];
    let rule = SYNTAX_RULES[seq.syntax];
    let i;
    let item;

    for (i = 0; i < seq.items.length; i += 1) {
        item = seq.items[i];

        if (i > 0 &&
            this.config.implicitMultiply &&
            rule &&
            rule.implicitMultiply &&
            this.editorNodesImplicitlyMultiply(seq.items[i - 1], item)) {

            tokens.push({ kind: "operator", op: "*", src: [] });
        }

        if (item.type === "operator") {
            tokens.push({ kind: "operator", op: item.op, src: [item.id] });
        } else if (item.type === "separator") {
            tokens.push({ kind: "comma", src: [item.id] });
        } else {
            tokens.push({ kind: "operand", node: this.semanticNode(item) });
        }
    }

    if (tokens.length === 0) return null;

    return this.parseSemanticList(tokens);
};

/* An operation; operands of the same associative operation are merged: (a+b)+c -> (+, a, b, c). */
MoodleMathKeyboard.prototype.makeSemanticOperation = function(op, operands, src) {
    let merged = [];
    let mergedSrc = (src || []).slice();
    let associative = op === "+" || op === "*" || op === "and" || op === "or";
    let i;

    for (i = 0; i < operands.length; i += 1) {
        if (associative && operands[i].type === "operation" && operands[i].op === op) {
            merged = merged.concat(operands[i].operands);
            mergedSrc = mergedSrc.concat(operands[i].src || []);
        } else {
            merged.push(operands[i]);
        }
    }

    return { type: "operation", op: op, operands: merged, src: mergedSrc };
};

/* Split tokens at operators of one level. Returns { parts: [[tokens]], operators: [token] }. */
MoodleMathKeyboard.prototype.splitSemanticTokens = function(tokens, isSplitter) {
    let parts = [[]];
    let operators = [];
    let i;

    for (i = 0; i < tokens.length; i += 1) {
        if (isSplitter(tokens[i], i)) {
            operators.push(tokens[i]);
            parts.push([]);
        } else {
            parts[parts.length - 1].push(tokens[i]);
        }
    }

    return { parts: parts, operators: operators };
};

MoodleMathKeyboard.prototype.parseSemanticList = function(tokens) {
    let self = this;
    let split = this.splitSemanticTokens(tokens, function(t) { return t.kind === "comma"; });

    if (split.operators.length === 0) return this.parseSemanticLevel(tokens, 0);

    return {
        type: "list",
        items: split.parts.map(function(part) { return self.parseSemanticLevel(part, 0); }),
        src: split.operators.reduce(function(a, t) { return a.concat(t.src); }, [])
    };
};

let SEMANTIC_LOGIC_LEVELS = ["implies", "or", "and"];

/* implies / or / and levels, then relations */
MoodleMathKeyboard.prototype.parseSemanticLevel = function(tokens, levelIndex) {
    let self = this;

    if (levelIndex >= SEMANTIC_LOGIC_LEVELS.length) return this.parseSemanticRelations(tokens);

    let level = SEMANTIC_LOGIC_LEVELS[levelIndex];
    let split = this.splitSemanticTokens(tokens, function(t) {
        return t.kind === "operator" && self.semanticOperatorLevel(t.op) === level;
    });

    if (split.operators.length === 0) return this.parseSemanticLevel(tokens, levelIndex + 1);

    return this.makeSemanticOperation(
        level,
        split.parts.map(function(part) { return self.parseSemanticLevel(part, levelIndex + 1); }),
        split.operators.reduce(function(a, t) { return a.concat(t.src); }, [])
    );
};

/* a R b -> relation; a R b S c -> (and, (R, a, b), (S, b, c)) */
MoodleMathKeyboard.prototype.parseSemanticRelations = function(tokens) {
    let self = this;
    let split = this.splitSemanticTokens(tokens, function(t) {
        return t.kind === "operator" && self.semanticOperatorLevel(t.op) === "relation";
    });
    let sides;
    let relations = [];
    let i;

    if (split.operators.length === 0) return this.parseSemanticAdditive(tokens);

    sides = split.parts.map(function(part) { return self.parseSemanticAdditive(part); });

    for (i = 0; i < split.operators.length; i += 1) {
        relations.push({
            type: "relation",
            op: split.operators[i].op,
            left: sides[i],
            right: sides[i + 1],
            src: split.operators[i].src
        });
    }

    return relations.length === 1 ? relations[0] : this.makeSemanticOperation("and", relations, []);
};

/*
 * + - ± ∓. An additive operator right after an operand is binary; at the
 * start or after another operator it is a unary sign of the following term.
 */
MoodleMathKeyboard.prototype.parseSemanticAdditive = function(tokens) {
    let self = this;
    let split = this.splitSemanticTokens(tokens, function(t, i) {
        return t.kind === "operator" &&
            self.semanticOperatorLevel(t.op) === "additive" &&
            i > 0 && tokens[i - 1].kind === "operand";
    });
    let terms = [this.parseSemanticTerm(split.parts[0])];
    let termsSrc = [];
    let i;
    let term;
    let op;

    function combine() {
        return terms.length === 1 ? terms[0] : self.makeSemanticOperation("+", terms, termsSrc);
    }

    for (i = 0; i < split.operators.length; i += 1) {
        op = split.operators[i];
        term = this.parseSemanticTerm(split.parts[i + 1]);

        if (op.op === "+") {
            terms.push(term);
            termsSrc = termsSrc.concat(op.src);
        } else if (op.op === "-") {
            terms.push(this.makeSemanticOperation("neg", [term], op.src));
            termsSrc = termsSrc.concat(op.src);
        } else {
            /* a ± b is its own node, never merged into + */
            terms = [this.makeSemanticOperation(op.op, [combine(), term], op.src)];
            termsSrc = [];
        }
    }

    return combine();
};

/* optional unary signs, then a product: -ab -> (neg, (*, a, b)) */
MoodleMathKeyboard.prototype.parseSemanticTerm = function(tokens) {
    let self = this;
    let first = tokens[0];

    if (!first) return { type: "missing" };

    if (first.kind === "operator" && this.semanticOperatorLevel(first.op) === "additive") {
        let operand = this.parseSemanticTerm(tokens.slice(1));

        if (first.op === "+") return operand;
        if (first.op === "-") return this.makeSemanticOperation("neg", [operand], first.src);
        return this.makeSemanticOperation(first.op, [operand], first.src);
    }

    let split = this.splitSemanticTokens(tokens, function(t) {
        return t.kind === "operator" && t.op === "*";
    });

    if (split.operators.length === 0) return this.parseSemanticFactor(tokens);

    return this.makeSemanticOperation(
        "*",
        split.parts.map(function(part) { return self.parseSemanticFactor(part); }),
        split.operators.reduce(function(a, t) { return a.concat(t.src); }, [])
    );
};

/*
 * A single operand; a signed factor as in 2·(-3) typed 2·-3; or operands
 * side by side without an implicit-multiply operator (e.g. 2π), which are a product.
 */
MoodleMathKeyboard.prototype.parseSemanticFactor = function(tokens) {
    if (tokens.length === 0) return { type: "missing" };
    if (tokens.length === 1 && tokens[0].kind === "operand") return tokens[0].node;
    if (tokens[0].kind === "operator") return this.parseSemanticTerm(tokens);

    let operands = [];
    let i;

    for (i = 0; i < tokens.length; i += 1) {
        if (tokens[i].kind !== "operand") return { type: "missing" };
        operands.push(tokens[i].node);
    }

    return this.makeSemanticOperation("*", operands, []);
};
MoodleMathKeyboard.prototype.renderFromDefinition = function(node, editing, def) {

    let result = def.render;
    let key;

    if (!def.children) return result;

    for (key in def.children) {
        if (!def.children.hasOwnProperty(key)) continue;

        let childDef = def.children[key];

        if (!childDef.renderAs) continue;

        let value = "";

        if (node[key]) {
            if (childDef.renderAs === "sequence") {
                value = this.renderSequence(node[key], editing);
            } else if (childDef.renderAs === "node") {
                value = this.renderNode(node[key], editing);
            }
        }

        result = result.split("#" + key + "#").join(value);
    }

    return result;
};

MoodleMathKeyboard.prototype.currentSyntax = function () {
    if (this.cursor.textNodeId !== null) {
        let node = this.findNode(this.editorAST, this.cursor.textNodeId);
        let parent = this.findParent(this.editorAST, node.id);

        if (parent && parent.parent && parent.parent.type === "sequence") {
            return parent.parent.syntax || "expression";
        }
    }

    let seq = this.currentSequence();

    if (seq) {
        return seq.syntax || "expression";
    }

    return "expression";
};
MoodleMathKeyboard.prototype.inNaturalNumberSlot = function () {
    return this.currentSyntax() === "natural";
};

MoodleMathKeyboard.prototype.getAST = function () {
    let result = {
        type: "chain",
        elements: []
    };
    let i;
    for (i = 0; i < this.editorAST.elements.length; i += 1) {
        result.elements.push(this.semanticSequence(this.editorAST.elements[i]));
    }
    return result;
};
MoodleMathKeyboard.prototype.getEditorAST = function () {
    return JSON.parse(JSON.stringify(this.editorAST));
};
/* ============================================================
   CALLBACK
   ============================================================ */
MoodleMathKeyboard.prototype.changed = function () {
    let latex = this.getLatex();
    let ast = this.getAST();

    if (typeof this.config.setValueFunc === "function") {
        this.config.setValueFunc(latex, ast);
    }

    if (typeof this.config.onChange === "function") {
        this.config.onChange({
            latex: latex,
            ast: ast,
            editorAST: this.getEditorAST()
        });
    }

    this.render(ast);
};
/* ============================================================
   MATHJAX BUTTON LABELS
   ============================================================ */
MoodleMathKeyboard.prototype.setMathLabel = function (button, latex) {
    button.setAttribute("data-math-label", latex);
    button.textContent = "\\(" + latex + "\\)";
};
MoodleMathKeyboard.prototype.typesetButtons = function (root) {
    let buttons = root.querySelectorAll("button[data-math-label]");
    if (!window.MathJax || !window.MathJax.typesetPromise || buttons.length === 0) {
        return;
    }
    queueMathJax(function () {
        return window.MathJax.typesetPromise(Array.prototype.slice.call(buttons));
    }).catch(function (error) {
        console.error("MathJax button error:", error);
    });
};
/* ============================================================
   DOM HELPERS
   ============================================================ */
MoodleMathKeyboard.prototype.applyButtonStyle = function (button) {
    button.style.minWidth = "52px";
    button.style.height = "42px";
    button.style.margin = "2px";
    button.style.padding = "3px 7px";
    button.style.border = "1px solid #999";
    button.style.borderRadius = "5px";
    button.style.backgroundColor = "#fff";
    button.style.cursor = "pointer";
    button.style.fontSize = "16px";
    button.style.verticalAlign = "middle";
};
MoodleMathKeyboard.prototype.makeButton = function (parent, latex, title, action) {
    let self = this;
    let button = document.createElement("button");
    button.type = "button";
    this.applyButtonStyle(button);
    if (latex !== null) {
        this.setMathLabel(button, latex);
    }
    if (title) button.title = this.getLocalizedText(title);
    button.onclick = function (event) {
        event.stopPropagation();
        if (self.config.readOnly) return;
        action();
    };
    parent.appendChild(button);
    return button;
};
MoodleMathKeyboard.prototype.makeTextButton = function (parent, text, title, action) {
    let self = this;
    let button = document.createElement("button");
    button.type = "button";
    button.textContent = text;
    this.applyButtonStyle(button);
    if (title) button.title = this.getLocalizedText(title);
    button.onclick = function (event) {
        event.stopPropagation();
        if (!self.config.readOnly) action();
    };
    parent.appendChild(button);
    return button;
};
MoodleMathKeyboard.prototype.makeRow = function (parent) {
    let row = document.createElement("div");
    row.style.whiteSpace = "nowrap";
    row.style.marginBottom = "4px";
    parent.appendChild(row);
    return row;
};
MoodleMathKeyboard.prototype.makePanel = function(name) {
    let self = this;
    let def = PANEL_DEFINITIONS[name];
    if (!def) return null;
    
    let panel = document.createElement("div");
    panel.setAttribute("data-panel-name", name);
    panel.style.display = "none";
    panel.style.backgroundColor = "#fff";
    panel.style.border = "1px solid #aaa";
    panel.style.borderRadius = "7px";
    panel.style.padding = "6px";
    panel.style.boxShadow = "0 2px 8px rgba(0,0,0,0.18)";
    panel.style.minWidth = "230px";
    panel.style.maxWidth = "310px";
    panel.style.boxSizing = "border-box";
    let header = document.createElement("div");
    header.style.display = "flex";
    header.style.justifyContent = "space-between";
    header.style.alignItems = "center";
    header.style.marginBottom = "5px";
    let titleSpan = document.createElement("span");
    titleSpan.textContent = def.title;
    titleSpan.style.fontWeight = "bold";
    header.appendChild(titleSpan);
    let close = document.createElement("button");
    close.type = "button";
    close.textContent = "×";
    close.style.width = "24px";
    close.style.height = "24px";
    close.style.padding = "0";
    close.style.border = "1px solid #999";
    close.style.borderRadius = "4px";
    close.style.backgroundColor = "#fff";
    close.onclick = function (event) {
        event.stopPropagation();
        self.closePanel(name);
    };
    header.appendChild(close);
    panel.appendChild(header);
    let body = document.createElement("div");
    body.setAttribute("data-panel-body", name);
    panel.appendChild(body);
    this.sidePanelsArea.appendChild(panel);
    this.panelElements[name] = panel;
    return body;
};
/* ============================================================
   INITIALIZATION
   ============================================================ */
const DISPLAY_FONT_SIZE = 22, DISPLAY_CHAR_EM = 0.6, DISPLAY_MIN_CHARS = 8;

MoodleMathKeyboard.prototype.init = function () {
    let host = document.getElementById(this.config.divId);
    if (!host) {
        throw new Error("MoodleMathKeyboard: container not found: " + this.config.divId);
    }
    this.root = document.createElement("div");
    this.root.style.position = "relative";
    this.root.style.fontFamily = "Arial, sans-serif";
    this.root.style.direction = "ltr";
    host.appendChild(this.root);

    this.displayContainer = document.createElement("div");

    this.displayContainer.style.position = "relative";
    this.displayContainer.style.marginBottom = "7px";
    this.displayContainer.style.display = "flex";
    this.displayContainer.style.alignItems = "stretch";
    this.displayContainer.style.gap = "4px";
    this.root.appendChild(this.displayContainer);
    /*
     * config.displayChars: the answer box holds about that many characters on one line (longer answers scroll). A
     * character is DISPLAY_CHAR_EM of the font size (a digit or a letter at the normal level); + padding, border, the
     * ⌨ button and the gap. Only the box: the keys popup keeps the whole width. Never wider than the container.
     */
    let displayChars = Math.round(Number(this.config.displayChars));
    if (displayChars > 0) {
        displayChars = Math.max(DISPLAY_MIN_CHARS, displayChars);
        this.displayContainer.style.maxWidth = (Math.ceil(displayChars * DISPLAY_CHAR_EM * DISPLAY_FONT_SIZE) + 20 + 2 + 42 + 4) + "px";
    }

    this.keyboardToggleButton = document.createElement("button");
    this.keyboardToggleButton.type = "button";
    this.keyboardToggleButton.textContent = "⌨";
    this.keyboardToggleButton.title = this.getLocalizedText("Open keyboard");
    this.keyboardToggleButton.style.width = "42px";
    this.keyboardToggleButton.style.border = "1px solid #888";
    this.keyboardToggleButton.style.borderRadius = "6px";
    this.keyboardToggleButton.style.backgroundColor = "#fff";
    this.keyboardToggleButton.style.cursor = "pointer";
    this.keyboardToggleButton.style.fontSize = "20px";

    this.keyboardToggleButton.onmousedown = function(event) { event.preventDefault(); };   // no focus (see the keys)
    this.keyboardToggleButton.onclick = function(event) {
        event.stopPropagation();
        self.showKeyboard();
    };

    this.displayContainer.appendChild(this.keyboardToggleButton);

    this.display = document.createElement("div");
    this.display.setAttribute("dir", "ltr");
    this.display.style.direction = "ltr";
    this.display.style.textAlign = "left";
    this.display.style.minHeight = "54px";
    this.display.style.border = "1px solid #888";
    this.display.style.borderRadius = "6px";
    this.display.style.padding = "8px 10px";
    this.display.style.backgroundColor = "#fff";
    this.display.style.fontSize = DISPLAY_FONT_SIZE + "px";
    this.display.style.boxSizing = "border-box";
    this.display.style.overflowX = "auto";
    this.display.style.flex = "1";
    this.display.style.minWidth = "0";
    this.displayContainer.appendChild(this.display);
    this.display.onclick = function(event) {
        event.stopPropagation();
        if (self.config.readOnly) return;
        self.showKeyboard();
        self.placeCursorAt(event.clientX, event.clientY);
    };

    this.caret = document.createElement("div");

    this.caret.style.position = "absolute";
    this.caret.style.width = "1px";
    this.caret.style.backgroundColor = "#000";
    this.caret.style.pointerEvents = "none";
    this.caret.style.display = "none";
    this.caret.style.zIndex = "10";

    this.displayContainer.appendChild(this.caret);

    this.keyboardArea = document.createElement("div");
    this.keyboardArea.style.display = "flex";
    this.keyboardArea.style.alignItems = "flex-start";
    this.keyboardArea.style.gap = "7px";
  
    this.sidePanelsArea = document.createElement("div");
    this.sidePanelsArea.style.display = "flex";
    this.sidePanelsArea.style.alignItems = "flex-start";
    this.sidePanelsArea.style.gap = "6px";
    this.sidePanelsArea.style.flexWrap = "wrap";
  
    this.mainPanel = document.createElement("div");
    this.mainPanel.style.backgroundColor = "#f7f7f7";
    this.mainPanel.style.border = "1px solid #aaa";
    this.mainPanel.style.borderRadius = "7px";
    this.mainPanel.style.padding = "6px";
    this.mainPanel.style.boxSizing = "border-box";
    this.mainPanel.style.whiteSpace = "nowrap";

    this.popup = document.createElement("div");
    this.popup.style.position = "absolute";
    this.popup.style.left = "0px";
    this.popup.style.top = "60px";
    this.popup.style.backgroundColor = "#f7f7f7";
    this.popup.style.border = "1px solid #555";
    this.popup.style.borderRadius = "8px";
    this.popup.style.padding = "6px";
    this.popup.style.boxShadow = "0 3px 12px rgba(0,0,0,0.25)";
    this.popup.style.zIndex = "99999";
    this.popup.style.display = "none"; 
    this.popup.onclick = function(event) {
        event.stopPropagation();
    };
    /*
     * A key does not take the focus when clicked (2026-10-25, the user): a focused key looked selected, and Enter /
     * Space would press it again. The click still runs; Tab can still reach the keys.
     */
    this.popup.addEventListener("mousedown", function(event) {
        if (event.target.closest && event.target.closest("button")) event.preventDefault();
    });
    this.root.appendChild(this.popup);

    let self = this;
    let title = document.createElement("div");
    title.style.direction = "ltr";
    title.style.cursor = "move";
    title.style.backgroundColor = "#ddd";
    title.style.padding = "4px";
    title.style.borderRadius = "5px";
    title.style.marginBottom = "6px";
    title.style.display = "flex";
    title.style.justifyContent = "space-between";
    title.style.alignItems = "center";

    let titleText = document.createElement("span");
    titleText.textContent = "Math Keyboard";
    title.appendChild(titleText);

    this.popupContent = document.createElement("div");
    this.popupContent.style.display = "flex";
    this.popupContent.style.alignItems = "flex-start";
    this.popupContent.style.gap = "7px";

    let closeButton = document.createElement("button");
    closeButton.type = "button";
    closeButton.textContent = "×";
    closeButton.title = this.getLocalizedText("Close");
    closeButton.style.border = "none";
    closeButton.style.backgroundColor = "transparent";
    closeButton.style.padding = "0";
    closeButton.style.cursor = "pointer";
    closeButton.style.fontSize = "20px";
    closeButton.onclick = function(event) {
        event.stopPropagation();
        self.hideKeyboard();
    };
    title.appendChild(closeButton);

    title.onmousedown = function(event) {
        if (event.target === closeButton) return;

        self.isDragging = true;
        self.dragDX = event.clientX - self.popup.offsetLeft;
        self.dragDY = event.clientY - self.popup.offsetTop;

        document.onmousemove = function(ev) {
            if (!self.isDragging) return;
            self.popup.style.left = (ev.clientX - self.dragDX) + "px";
            self.popup.style.top = (ev.clientY - self.dragDY) + "px";
        };

        document.onmouseup = function() {
                self.isDragging = false;
                document.onmousemove = null;
                document.onmouseup = null;
            };
    };

    this.popup.appendChild(title);
    this.popup.appendChild(this.popupContent);

    this.popupContent.appendChild(this.mainPanel);
    this.popupContent.appendChild(this.sidePanelsArea);
    this.dragBar = title;

    this.buildAllPanels();
    this.buildMainPanel();
    if (this.config.debug) this.buildDebugArea();
    
    this.renderWhenMathJaxReady();

    function typesetMainPanelWhenReady() {
        if (window.MathJax && window.MathJax.typesetPromise) {
            self.typesetButtons(self.mainPanel);
            return;
        }

        setTimeout(typesetMainPanelWhenReady, 20);
    }

    typesetMainPanelWhenReady();
};
MoodleMathKeyboard.prototype.showKeyboard = function() {
    if (!this.popup) return;
    this.popup.style.display = "block";
};

MoodleMathKeyboard.prototype.hideKeyboard = function() {
    if (!this.popup) return;
    this.popup.style.display = "none";
};

MoodleMathKeyboard.prototype.renderWhenMathJaxReady = function () {
    let self = this;

    if (window.MathJax && window.MathJax.typesetPromise) {
        this.render();
        return;
    }

    setTimeout(function () {
        self.renderWhenMathJaxReady();
    }, 20);
};
/* ============================================================
   MAIN PANEL
   ============================================================ */
let PANEL_DEFINITIONS = {
    variables: { title: "Variables / constants", persistent: true },
    functions: { title: "Functions", persistent: true },
    structures: { title: "Structures", persistent: true },   // stays open with other panels; major keys close it
    symbols: { title: "Symbols", persistent: true },
    units: { title: "Units", persistent: false }
};
MoodleMathKeyboard.prototype.closeNonPersistentPanels = function(exceptName) {
    let name;

    for (name in PANEL_DEFINITIONS) {
        if (!Object.prototype.hasOwnProperty.call(PANEL_DEFINITIONS, name)) continue;
        if (name === exceptName) continue;
        if (PANEL_DEFINITIONS[name].persistent) continue;

        this.closePanel(name);
    }
};
MoodleMathKeyboard.prototype.buildMainPanel = function () {
    let self = this;
    let row;
    row = this.makeRow(this.mainPanel);
    
    let i;

    for (i = 0; i < FIXED_EXPONENT_KEYS.length; i += 1) {
        (function(def) {
            self.makeButton(row, def.latex, def.title, function() {
                self.insertFixedExponent(def.exponent);
            });
        })(FIXED_EXPONENT_KEYS[i]);
    }
    this.makeButton(row, "x^{\\square}", "Power", function () {
        self.insertPower();
    });
    this.makeButton(row, "\\sqrt{\\square}", "Square root", function () {
        self.insertSqrt();
    });
    this.makeButton(row, "\\sqrt[\\square]{x}", "Nth root", function() {
        self.insertNthRoot();
    });
    this.makeButton(row, "x_{\\square}", "Subscript", function () {
        self.insertSubscript();
    });
    
    row = this.makeRow(this.mainPanel);
    this.makeButton(row, "\\pi", "Pi", function() {
        self.insertConstant("pi", "\\pi ");
    });
    this.makeButton(row, "x{.\\!.\\!.}", "Variables and constants", function () {
        self.togglePanel("variables");
    });
    /* a panel's button only when the configuration puts something in the panel */
    if (this.panelHasContent("functions")) {
        this.makeButton(row, "f(){.\\!.\\!.}", "Functions", function () {
            self.togglePanel("functions");
        });
    }
    if (this.panelHasContent("structures")) {
        this.makeButton(row, "\\int\\;\\sum", "Structures", function () {
            self.togglePanel("structures");
        });
    }
    if (this.panelHasContent("symbols")) {
        this.makeButton(row, "\\infty\\;\\le", "Symbols", function () {
            self.togglePanel("symbols");
        });
    }
    if (this.config.withUnits) {
        this.makeButton(row, "[\\mathrm{u}]", "Select units", function() {
            self.togglePanel("units");
        });
    }
    row = this.makeRow(this.mainPanel);
    this.makeButton(row, "\\frac{\\square}{\\square}", "Fraction / mixed fraction", function () {
        self.insertSimpleFraction();
    });
    this.makeButton(row, "\\left(\\square\\right)", "Parentheses", function () {
        self.insertGroup();
    });

    if (this.config.sets) {
        this.makeButton(row, "\\left\\{\\square\\right\\}", "Set", function() {
            self.insertSet();
        });
    }

    this.makeCommaButton(row, COMMA_SYMBOL); 

    this.makeTextButton(row, "DEL", "Delete left", function () {
        self.deleteLeft();
    });
    this.makeTextButton(row, "AC", "Clear all", function () {
        self.clearAll();
    });
    let table = document.createElement("table");
    table.style.borderCollapse = "separate";
    table.style.borderSpacing = "3px";
    table.style.marginTop = "2px";
    table.style.margin = "2px auto 0 auto";
    this.mainPanel.appendChild(table);
    let rows = [["7", "8", "9", "/"], ["4", "5", "6", "*"], ["1", "2", "3", "-"], ["0", ".", "SCI", "+"]];
    let r;
    let c;
    for (r = 0; r < rows.length; r += 1) {
        let tr = document.createElement("tr");
        table.appendChild(tr);
        for (c = 0; c < rows[r].length; c += 1) {
            let td = document.createElement("td");
            tr.appendChild(td);
            this.buildCalculatorKey(td, rows[r][c]);
        }
    }

    // insert arrows around the = button 
    row = this.makeRow(this.mainPanel);
    row.style.textAlign = "center";
    this.makeTextButton(row, "←", "Move left", function () {
        self.moveCursor(-1);
    });
    
    if (this.config.enableEquals) {
       
        let equals = this.makeButton(row, "=", "Equals / next chain element", function () {
            self.insertEquals();
        });
        equals.style.width = "134px";
    }
    this.makeTextButton(row, "→", "Move right", function () {
        self.moveCursor(1);
    });
};

/* ============================================================
   CALCULATOR KEYS
   ============================================================ */
MoodleMathKeyboard.prototype.buildCalculatorKey = function (td, key) {
    let self = this;
    if (key >= "0" && key <= "9") {
        this.makeButton(td, key, key, function () {
            self.insertDigit(key);
        });
        return;
    }
    if (key === ".") {
        this.makeButton(td, ".", "Decimal point", function () {
            self.insertDecimal();
        });
        return;
    }
    if (key === "/") {
        this.makeButton(td, "\\div", "Fraction / mixed fraction", function () {
            self.insertDivide();
        });
        return;
    }
    if (key === "*") {
        this.makeButton(td, "\\times", "Multiply", function () {
            self.insertOperator("*", true);
        });
        return;
    }
    if (key === "-") {
        this.makeButton(td, "-", "Minus", function () {
            self.insertOperator("-", true);
        });
        return;
    }
    if (key === "+") {
        this.makeButton(td, "+", "Plus", function () {
            self.insertOperator("+", true);
        });
        return;
    }
    if (key === "SCI") {
        this.makeButton(td, "\\times10^{\\square}", "Scientific notation", function () {
            self.insertScientific();
        });
    }
};
/* ============================================================
   PANELS
   ============================================================ */
MoodleMathKeyboard.prototype.buildAllPanels = function() {
    if (this.config.withUnits) {
        this.buildUnitsPanel(this.makePanel("units"));
    }
    this.buildStructuresPanel(this.makePanel("structures"));
    this.buildVariablesPanel(this.makePanel("variables"));
    this.buildFunctionsPanel(this.makePanel("functions"));
    this.buildSymbolsPanel(this.makePanel("symbols"));

    
};
MoodleMathKeyboard.prototype.addPanelHeading = function (body, text) {
    let div = document.createElement("div");
    div.textContent = text;
    div.style.fontWeight = "bold";
    div.style.fontSize = "12px";
    div.style.marginTop = "4px";
    div.style.marginBottom = "2px";
    body.appendChild(div);
};
/*
 * Does the configuration put any key in this panel? (Its button is not shown otherwise.) Must agree with the
 * build...Panel functions. The variables panel always has the constant e.
 */
MoodleMathKeyboard.prototype.panelHasContent = function (panel) {
    let config = this.config;
    let any = function (flags, names) {
        flags = flags || {};
        return names.some(function (name) { return !!flags[name]; });
    };
    let groupName;

    if (panel === "functions") {
        return any(config.functions, ["logarithmic", "trigonometric", "inverseTrigonometric",
            "hyperbolic", "inverseHyperbolic", "namedFunction"]);
    }
    if (panel === "structures") {
        let structures = config.structures || {};
        let vector = structures.vector === true ? "arrow" : structures.vector;
        return any(structures, ["absoluteValue", "integral", "evaluation", "summation", "product", "limit",
            "derivative", "partialDerivative"]) ||
            vector === "arrow" || vector === "underline" || vector === "both" ||
            !!config.complexNumbers;   // the conjugate
    }
    if (panel === "symbols") {
        for (groupName in SYMBOL_GROUPS) {
            if (Object.prototype.hasOwnProperty.call(SYMBOL_GROUPS, groupName) &&
                config.symbols && config.symbols[SYMBOL_GROUPS[groupName].enabledBy]) return true;
        }
        return false;
    }
    if (panel === "units") return !!config.withUnits;
    return true;
};
MoodleMathKeyboard.prototype.buildVariablesPanel = function (body) {
    let self = this;
    let row;
    let i;
    this.addPanelHeading(body, "Constants");
    row = this.makeRow(body);
    
    if (this.config.complexNumbers) {
        this.makeButton(row, "i", "Imaginary unit", function () {
            self.insertConstant("i", "i");
        });
    }
    this.makeButton(row, "e", "Euler's number", function () {
        self.insertConstant("e", "e");
    });
    this.addPanelHeading(body, "Variables");
    row = null;
    for (i = 0; i < this.config.variables.length; i += 1) {
        if (i % 4 === 0) row = this.makeRow(body);
        (function (def) {
            self.makeButton(row, def.latex, def.label || def.id, function () {
                self.insertVariable(def, false);
            });
        })(this.config.variables[i]);
    }
    this.buildDeltaKeys(body);
};
/*
 * Δx, Δt, Δv (4.4.0, config.deltaVariables): "the change in x" is one quantity in junior high, before dx. Each key
 * puts one variable - name "d" + the letter (dx, the name the teacher's answer uses), shown as \Delta x - so Δx·Δt is
 * two factors, not Δ·x·Δ·t, and DEL removes all of Δx. A letter that is one of config.variables takes its LaTeX
 * (theta → \Delta \theta). The tooltip names the letter as it looks ("Change in θ"): the item's label, else that
 * variable's label, else the Greek letter of a Greek name, else the name.
 */
let GREEK_LETTERS = {
    alpha: "α", beta: "β", gamma: "γ", delta: "δ", epsilon: "ε", zeta: "ζ", eta: "η", theta: "θ", iota: "ι",
    kappa: "κ", lambda: "λ", mu: "μ", nu: "ν", xi: "ξ", rho: "ρ", sigma: "σ", tau: "τ", upsilon: "υ", phi: "φ",
    chi: "χ", psi: "ψ", omega: "ω",
    Gamma: "Γ", Delta: "Δ", Theta: "Θ", Lambda: "Λ", Xi: "Ξ", Pi: "Π", Sigma: "Σ", Upsilon: "Υ", Phi: "Φ",
    Psi: "Ψ", Omega: "Ω"
};
MoodleMathKeyboard.prototype.getDeltaDefinitions = function () {
    let list = this.config.deltaVariables || [];
    let result = [];
    let i;
    let j;
    let item;
    let name;
    let latex;
    let shown;
    for (i = 0; i < list.length; i += 1) {
        /* "x", or { id: "theta", latex: "\\theta", label: "θ" } for a letter that is not one of the variables */
        item = typeof list[i] === "string" ? { id: list[i].trim() } : list[i] || {};
        name = typeof item.id === "string" ? item.id : "";
        if (!name) continue;
        latex = item.latex || name;
        shown = item.label || "";
        for (j = 0; j < this.config.variables.length; j += 1) {
            if (this.config.variables[j].id !== name) continue;
            if (this.config.variables[j].latex) latex = this.config.variables[j].latex;
            if (!shown && this.config.variables[j].label) shown = this.config.variables[j].label;
        }
        if (!shown || shown === name) shown = GREEK_LETTERS[name] || name;
        result.push({ id: "d" + name, label: "d" + name, latex: "\\Delta " + latex, of: shown });
    }
    return result;
};
MoodleMathKeyboard.prototype.buildDeltaKeys = function (body) {
    let self = this;
    let defs = this.getDeltaDefinitions();
    let row = null;
    let i;
    if (!defs.length) return;
    this.addPanelHeading(body, this.getLocalizedText("Change (Δ)"));
    for (i = 0; i < defs.length; i += 1) {
        if (i % 4 === 0) row = this.makeRow(body);
        (function (def) {
            let button = self.makeButton(row, def.latex, null, function () {
                self.insertVariable(def, false);
            });
            let words = self.getLocalizedText("Change in");
            if (!/[\s-]$/.test(words)) words += " ";          // "Change in x", "השינוי ב-x"
            button.title = words + def.of;
        })(defs[i]);
    }
};
MoodleMathKeyboard.prototype.buildFunctionsPanel = function (body) {
    let self = this;
    let row;
    if (this.config.functions.logarithmic) {
        this.addPanelHeading(body, "Logarithmic");
        row = this.makeRow(body);
        this.makeButton(row, "\\ln", "Natural logarithm", function () {
            self.insertFunction("ln", "\\ln", null);
        });
        this.makeButton(row, "\\log", "Base 10 logarithm", function () {
            self.insertFunction("log10", "\\log", null);
        });
        this.makeButton(row, "\\log_{a}", "Arbitrary-base logarithm", function () {
            self.insertLogWithBase();
        });
    }
    if (this.config.functions.trigonometric) {
        this.addPanelHeading(body, "Trigonometric");
        row = this.makeRow(body);
        this.makeButton(row, "\\sin", "Sine", function () {
            self.insertFunction("sin", "\\sin", null);
        });
        this.makeButton(row, "\\cos", "Cosine", function () {
            self.insertFunction("cos", "\\cos", null);
        });
        this.makeButton(row, "\\tan", "Tangent", function () {
            self.insertFunction("tan", "\\tan", null);
        });
    }
    if (this.config.functions.inverseTrigonometric) {
        row = this.makeRow(body);
        this.makeButton(row, "\\sin^{-1}", "Inverse sine", function () {
            self.insertFunction("asin", "", "\\sin");
        });
        this.makeButton(row, "\\cos^{-1}", "Inverse cosine", function () {
            self.insertFunction("acos", "", "\\cos");
        });
        this.makeButton(row, "\\tan^{-1}", "Inverse tangent", function () {
            self.insertFunction("atan", "", "\\tan");
        });
    }
    if (this.config.functions.hyperbolic) {
        this.addPanelHeading(body, "Hyperbolic");
        row = this.makeRow(body);
        this.makeButton(row, "\\sinh", "Hyperbolic sine", function () {
            self.insertFunction("sinh", "\\sinh", null);
        });
        this.makeButton(row, "\\cosh", "Hyperbolic cosine", function () {
            self.insertFunction("cosh", "\\cosh", null);
        });
        this.makeButton(row, "\\tanh", "Hyperbolic tangent", function () {
            self.insertFunction("tanh", "\\tanh", null);
        });
    }
    if (this.config.functions.inverseHyperbolic) {
        row = this.makeRow(body);
        this.makeButton(row, "\\sinh^{-1}", "Inverse hyperbolic sine", function () {
            self.insertFunction("asinh", "", "\\sinh");
        });
        this.makeButton(row, "\\cosh^{-1}", "Inverse hyperbolic cosine", function () {
            self.insertFunction("acosh", "", "\\cosh");
        });
        this.makeButton(row, "\\tanh^{-1}", "Inverse hyperbolic tangent", function () {
            self.insertFunction("atanh", "", "\\tanh");
        });
    }
    if (this.config.functions.namedFunction) {
        this.addPanelHeading(body, "Named function");
        row = this.makeRow(body);
        this.makeButton(row, "f\\left(\\square\\right)", "Named function", function () {
            self.insertNamedFunction();
        });
        this.makeButton(row, "'", "Prime", function () {
            self.applyPrime();
        });
    }
};
/*
 * Two groups, no titles (2026-10-25, the user): the major constructs - usually once in an answer, so the panel closes
 * after the key (and the derivatives, which leave it open as before) - then the minor ones - often several times in
 * one answer, so the panel stays open. A thin line between the groups when both have keys.
 */
MoodleMathKeyboard.prototype.buildStructuresPanel = function (body) {
    let self = this;
    let btnCount = 0;
    let row;
    function checkRow() {
        if ( btnCount % 5 == 0 ) {
            row = self.makeRow(body);
        }
        btnCount++;

    }

    /* major constructs */
    if (this.config.structures.limit) {
        checkRow();
        this.makeButton(row, "\\lim", "Limit", function () {
            self.insertLimit();
            self.closePanel("structures");
        });
    }
    if (this.config.structures.integral) {
        checkRow();
        this.makeButton(row, "\\int", "Integral", function () {
            self.insertIntegral();
            self.closePanel("structures");
        });
    }
    if (this.config.structures.evaluation) {
        checkRow();
        this.makeButton(row, "F\\bigg|_{a}^{b}", "Evaluate between bounds", function () {
            self.insertEvaluation();
            self.closePanel("structures");
        });
    }
    if (this.config.structures.summation) {
        checkRow();
        this.makeButton(row, "\\sum", "Summation", function () {
            self.insertIndexedOperator("sum");
            self.closePanel("structures");
        });
    }
    if (this.config.structures.product) {
        checkRow();
        this.makeButton(row, "\\prod", "Product", function () {
            self.insertIndexedOperator("product");
            self.closePanel("structures");
        });
    }
    if (this.config.structures.derivative) {
        checkRow();
        this.makeButton(row, "\\frac{d}{dx}", "Derivative", function() {
            self.insertDerivative("ordinary");
           // self.closePanel("structures");
        });
    }

    if (this.config.structures.partialDerivative) {
        checkRow();
        this.makeButton(row, "\\frac{\\partial}{\\partial x}", "Partial derivative", function() {
            self.insertDerivative("partial");
           // self.closePanel("structures");
        });
    }

    /* minor constructs: a new row, the panel stays open */
    let majorCount = btnCount;
    btnCount = 0;
    function checkMinorRow() {
        let first = btnCount === 0;
        checkRow();
        if (first && majorCount > 0) {
            row.style.borderTop = "1px solid #ccc";
            row.style.paddingTop = "4px";
        }
    }
    let vectorNotation = this.config.structures.vector === true ? "arrow" : this.config.structures.vector;

    if (vectorNotation === "arrow" || vectorNotation === "both") {
        checkMinorRow();
        this.makeButton(row, "\\vec{u}", "Vector (arrow)", function() {
            self.insertVector("arrow");
        });
    }
    if (vectorNotation === "underline" || vectorNotation === "both") {
        checkMinorRow();
        this.makeButton(row, "\\underline{u}", "Vector (underline)", function() {
            self.insertVector("underline");
        });
    }
    if (this.config.structures.absoluteValue) {
        checkMinorRow();
        this.makeButton(row, "\\left|x\\right|", "Absolute value", function () {
            self.insertAbsolute();
        });
    }
    if (this.config.complexNumbers) {
        checkMinorRow();
        this.makeButton(row, "\\bar{x}", "Conjugate", function() {
            self.insertConjugate();
        });
    }
};
MoodleMathKeyboard.prototype.makeClearUnitButton = function(parent) {
    let self = this;
    let button = document.createElement("button");
    button.type = "button";
    button.title = this.getLocalizedText({ en: "No unit", he: "ללא יחידה", ar: "بدون وحدة" });
    button.textContent = button.title;
    button.style.minWidth = "52px";
    button.style.height = "36px";
    button.style.margin = "2px";
    button.onclick = function() {
        self.clearUnit();
    };
    parent.appendChild(button);
    return button;
};

/*
 * unitCategories: { length: true, time: true, ... }
 * A group is shown if its own name or its category name is true.
 * Missing / null unitCategories -> show everything but the category added later (forceAndPressure, 4.4.0), which
 * shows only when named, so the panel of questions made before stays the same.
 */
MoodleMathKeyboard.prototype.isUnitGroupEnabled = function(categoryName, groupName) {
    let filter = this.config.unitCategories;

    if (!filter) return categoryName !== "forceAndPressure";

    return filter[groupName] === true || filter[categoryName] === true;
};

MoodleMathKeyboard.prototype.buildUnitsPanel = function(body) {
    let categoryName;
    let groupName;
    let category;
    let group;
    let row = null;
    let i;
    let column = 0;
    row = this.makeRow(body);
    this.makeClearUnitButton(row);

    for (categoryName in UNIT_GROUPS) {
        if (!Object.prototype.hasOwnProperty.call(UNIT_GROUPS, categoryName)) continue;

        category = UNIT_GROUPS[categoryName];

        let categoryTitle = null;

        for (groupName in category.groups) {
            if (!Object.prototype.hasOwnProperty.call(category.groups, groupName)) continue;
            if (!this.isUnitGroupEnabled(categoryName, groupName)) continue;

            /*
             * Category title only once, and only if it has a visible group.
             */
            if (!categoryTitle) {
                categoryTitle = document.createElement("div");
                categoryTitle.textContent = this.getLocalizedText(category.title);
                categoryTitle.style.fontWeight = "bold";
                categoryTitle.style.marginTop = "6px";
                body.appendChild(categoryTitle);
            }

            group = category.groups[groupName];

            let groupTitle = document.createElement("div");
            groupTitle.textContent = this.getLocalizedText(group.title);
            groupTitle.style.fontSize = "12px";
            groupTitle.style.marginTop = "4px";
            body.appendChild(groupTitle);

            row = this.makeRow(body);
            column = 0;

            for (i = 0; i < group.units.length; i += 1) {
                if (column === 5) {
                    row = this.makeRow(body);
                    column = 0;
                }

                this.makeUnitButton(row, group.units[i]);
                column += 1;
            }
        }
    }
};

MoodleMathKeyboard.prototype.makeUnitButton = function(parent, unit) {
    let self = this;
    let button = document.createElement("button");
    button.type = "button";
    button.setAttribute("data-math-label", unit.latex);
    button.textContent = unit.symbol;
    button.title = this.getUnitName(unit);
    button.style.minWidth = "52px";
    button.style.height = "36px";
    button.style.margin = "2px";
    button.onclick = function() {
        self.selectUnit(unit);
    };
    parent.appendChild(button);
    return button;
};

MoodleMathKeyboard.prototype.selectUnit = function(unit) {
    this.unitValue = unit.value;
    this.unitScale = unit.scale;
    this.closePanel("units");
    this.changed();
};
MoodleMathKeyboard.prototype.clearUnit = function() {
    this.unitValue = "";
    this.unitScale = 1;
    this.closePanel("units");
    this.changed();
};
MoodleMathKeyboard.prototype.getUnitLatex = function() {
    if (!this.unitValue) return "";

    let categoryName;
    let groupName;
    let category;
    let group;
    let i;
    let unit;

    for (categoryName in UNIT_GROUPS) {
        if (!Object.prototype.hasOwnProperty.call(UNIT_GROUPS, categoryName)) continue;

        category = UNIT_GROUPS[categoryName];

        for (groupName in category.groups) {
            if (!Object.prototype.hasOwnProperty.call(category.groups, groupName)) continue;

            group = category.groups[groupName];

            for (i = 0; i < group.units.length; i += 1) {
                unit = group.units[i];

                if (unit.value === this.unitValue) {
                    return unit.latex;
                }
            }
        }
    }

    return "";
};
MoodleMathKeyboard.prototype.getEditingDisplayLatex = function() {
    let latex = this.getEditingLatex();
    let unitLatex = this.getUnitLatex();

    if (unitLatex) latex += "\\;" + unitLatex;

    return latex;
};
MoodleMathKeyboard.prototype.getUnit = function() {
    return this.unitValue;
};

MoodleMathKeyboard.prototype.getUnitScale = function() {
    return this.unitScale;
};
MoodleMathKeyboard.prototype.buildSymbolsPanel = function(body) {
    let groupName;
    for (groupName in SYMBOL_GROUPS) {
        if (!Object.prototype.hasOwnProperty.call(SYMBOL_GROUPS, groupName)) continue;
        let group = SYMBOL_GROUPS[groupName];
        if (this.config.symbols[group.enabledBy]) this.addSymbolGroup(body, groupName);
    }
};

MoodleMathKeyboard.prototype.addSymbolGroup = function(body, groupName) {
    let self = this;
    let group = SYMBOL_GROUPS[groupName];
    let row = null;
    let i;
    if (!group) return;

    this.addPanelHeading(body, group.title);

    for (i = 0; i < group.symbols.length; i += 1) {
        if (i % 5 === 0) row = this.makeRow(body);

        (function(symbol) {
            /* and / or: the label in the configured notation (∧ ∨, AND OR, or words in the keyboard's language) */
            let logic = symbol.op === "and" || symbol.op === "or";
            let button = self.makeButton(row, logic ? self.logicLatex(symbol.op) : symbol.latex, symbol.title,
                symbol.type == "separator"  ? function() {self.insertSeparator(symbol);} :
                function() {self.insertSymbolDefinition(symbol);}
            );
            button.style.minWidth = "42px";
            button.style.width = logic && (self.config.logicNotation || "symbols") !== "symbols" ? "auto" : "42px";
        })(group.symbols[i]);
    }
};

MoodleMathKeyboard.prototype.insertPhysicalSymbol = function(id) {
    let group = SYMBOL_GROUPS.general.symbols;
    let i;

    for (i = 0; i < group.length; i += 1) {
        if (group[i].id === id) {
            this.insertSymbolDefinition(group[i]);
            return;
        }
    }
};
/* < and > typed: as the keys of the Relations group - only when the keyboard has that group */
MoodleMathKeyboard.prototype.insertPhysicalRelation = function(op) {
    if (!this.config.symbols || !this.config.symbols.relations) return;
    this.insertOperator(op, true);
};
MoodleMathKeyboard.prototype.makeCommaButton = function(row, symbol) {
    let self = this;

    let button = self.makeButton(row, symbol.latex, symbol.title, 
        function() {self.insertSeparator(symbol);} 
    );
    button.style.minWidth = "42px";
    button.style.width = "42px";
};

MoodleMathKeyboard.prototype.insertSeparator = function(def) {
    /*
     * A comma at the top level too (2026-10-23): "x = 1, 5", "x ≠ 1, 5" - not a proper form, but students write it;
     * it was dropped and the digits joined (x = 15). The tree makes it a list; the checker recognizes it.
     * Inner slots (exponents, fraction parts...) still take a comma only inside brackets.
     */
    let atRoot = def.id === "comma" && this.normalizeCursorToSequence() && this.cursorAtRootElement() &&
        ACTION_RULES.comma.validate(this);
    if (!atRoot && !this.syntaxAllows(def.id)) return;

    if (!this.normalizeCursorToSequence()) return;

    let node = {
        id: this.newId(),
        type: "separator",
        separator: def.id
    };

    if (this.insertIntoSequence(node)) this.changed();
};
MoodleMathKeyboard.prototype.insertSymbolDefinition = function(symbol) {
    if (!symbol) return;

    if (symbol.type === "symbol") {
        if (!this.syntaxAllows("symbol") && !this.syntaxAllows("constant")) return;
        this.insertConstant(symbol.id, symbol.latex);
        return;
    }

    if (symbol.type === "operator") {
        this.insertOperator(symbol.op, true);
        return;
    }

    if (symbol.type === "postfix") {
        if (!this.syntaxAllows("postfix")) return;
        this.wrapPreviousPostfix(symbol.action);
    }
};
MoodleMathKeyboard.prototype.nodeBeforeCursor = function() {
    if (this.cursor.textNodeId !== null) {
        let node = this.findNode(this.editorAST, this.cursor.textNodeId);
        let parentInfo = this.findParent(this.editorAST, this.cursor.textNodeId);

        if (!node || !parentInfo || parentInfo.parent.type !== "sequence") return null;

        if (this.cursor.charOffset > 0) return node;

        if (parentInfo.index <= 0) return null;

        return parentInfo.parent.items[parentInfo.index - 1];
    }

    let seq = this.currentSequence();
    if (!seq || this.cursor.offset <= 0) return null;

    return seq.items[this.cursor.offset - 1];
};

MoodleMathKeyboard.prototype.sequenceCharCount = function(seq) {
    let count = 0;
    let i;
    let node;

    if (!seq) return 0;

    for (i = 0; i < seq.items.length; i += 1) {
        node = seq.items[i];

        if (node.type === "variable") {
            count += (node.name || "").length;
        } else if (node.type === "identifierChar") {
            count += 1;
        } else {
            count += 1;
        }
    }

    return count;
};

MoodleMathKeyboard.prototype.getNodeDefinition = function(node) {
    if (!node) return null;
    return NODE_DEFS[node.type] || null;
};

MoodleMathKeyboard.prototype.forEachChild = function(node, callback) {
    if (!node) return;

    let def = this.getNodeDefinition(node);

    if (!def || !def.children) return;

    let key;
    let i;

    for (key in def.children) {
        if (!def.children.hasOwnProperty(key)) continue;

        let childDef = def.children[key];
        let value = node[key];

        if (!value) continue;

        if (childDef.multiple) {
            for (i = 0; i < value.length; i += 1) {
                if (value[i]) {
                    callback(value[i], key, i);
                }
            }
        } else {
            callback(value, key, null);
        }
    }
};
MoodleMathKeyboard.prototype.forEachCursorChild = function(node, callback) {
    if (!node) return;
    
    let def = this.getNodeDefinition(node);

    if (!def || !def.children) return;

    let cursorChildren = [];
    let key;
    let i;

    for (key in def.children) {
        if (!def.children.hasOwnProperty(key)) continue;

        let childDef = def.children[key];

        if (!childDef.cursor) continue;

        if (childDef.cursor.condition && !childDef.cursor.condition(node, this)) {
            continue;
        }

        cursorChildren.push({
            key: key,
            order: childDef.cursor.order,
            multiple: !!childDef.multiple
        });
    }

    cursorChildren.sort(function(a, b) {
        return a.order - b.order;
    });

    for (i = 0; i < cursorChildren.length; i += 1) {
        let info = cursorChildren[i];
        let value = node[info.key];
        let j;

        if (!value) continue;

        if (info.multiple) {
            for (j = 0; j < value.length; j += 1) {
                if (value[j]) {
                    callback(value[j], info.key, j);
                }
            }
        } else {
            callback(value, info.key, null);
        }
    }
};

/* ============================================================
   NODE DEFINITIONS
   ============================================================ */

let NODE_DEFS = {

    /* --------------------------------------------------------
       Containers
       -------------------------------------------------------- */

    chain: {
        children: {
            elements: {
                multiple: true,
                cursor: { order: 1}
            }
        }
    },

    sequence: {
        children: {
            items: {
                multiple: true
            }
        },

        render: function(kbd, node, editing) {
            return kbd.renderSequence(node, editing);
        }
    },


    /* --------------------------------------------------------
       Leaf nodes
       -------------------------------------------------------- */

    number: {
        render: function(kbd, node) { return node.text; },

        semantic: {
            type: "number",
            copy: {
                value: "text"
            }
        }
    },

    identifierChar: {
        render: function(kbd, node) { return kbd.identifierLatex(node.text, node.latex); },

        semantic: {
            type: "identifierChar",
            copy: {
                text: "text"
            }
        }
    },
    variable: {
        /* a Greek variable (latex \Psi) shows as the letter; braces keep \psi x from reading as \psix */
        render: function(kbd, node) { return kbd.identifierLatex(node.name, node.latex); },

        /* latexIfDifferent (4.4.0): the key's LaTeX goes into the AST when it is not the name (\Delta x for dx,
           \alpha for alpha), so the feedback shows the variable as its key does; the checker ignores it in grading */
        semantic: {
            type: "variable",
            copy: {
                name: "name"
            },
            latexIfDifferent: true
        }
    },
   constant: {
        render: function(kbd, node) { return (node.latex) || node.name; },

        semantic: {
            type: "constant",
            copy: {
                name: "name"
            }
        }
    },

    separator: {
        render: function(kbd, node) { return node.separator === "comma" ? "," : ""; },

        semantic: {
            type: "separator"
        }
    },

    operator: {
        render: function(kbd, node, editing) {
            let def = kbd.getOperatorDefinition(node.op);

            if (node.op === "*") {
                return kbd.multiplyLatex();
            }

            if (node.op === "and" || node.op === "or") {
                return kbd.logicLatex(node.op);
            }

            if (def) {
                return def.latex;
            }

            return node.op;
        },

        semantic: {
            type: "operator",
            copy: {
                op: "op",
                explicit: "explicit"
            }
        }
    },

    placeholder: {
        render: function(kbd, node, editing) {
            return editing ? "\\square" : "";
        },

        semantic: function(kbd, node) {
            return {
                type: "placeholder",
                required: node.required === true
            };
        }
    },

    /* --------------------------------------------------------
       Simple structures
       -------------------------------------------------------- */
    group: {
        children: {
            content: {
                renderAs: "sequence",
                convertAs: "sequence",
                cursor: { order: 1 },
                placeholder: PLACEHOLDER_ID.GROUP_CONTENT
            }
        },

        render: "\\left(#content#\\right)",

        /* parentheses only group - the tree shows the grouping; with commas the group is a tuple (or vector) */
        semantic: function(kbd, node) {
            let content = kbd.semanticSequence(node.content);

            if (content && content.type === "list") {
                return { type: "tuple", elements: content.items, src: [node.id] };
            }

            return content || { type: "missing", src: [node.id] };
        }
    },

    set: {
        children: {
            content: {
                renderAs: "sequence",
                convertAs: "sequence",
                cursor: { order: 1 },
                placeholder: PLACEHOLDER_ID.SET_CONTENT
            }
        },

        render: "\\left\\{#content#\\right\\}",

        semantic: function(kbd, node) {
            let content = kbd.semanticSequence(node.content);
            let elements = !content ? [] : content.type === "list" ? content.items : [content];

            return { type: "set", elements: elements };
        }
    },

    sqrt: {
        children: {
            argument: {
                renderAs: "sequence",
                convertAs: "sequence",
                cursor: {
                    order: 1
                },
            placeholder: PLACEHOLDER_ID.RADICAND
            }
        },

        render: "\\sqrt{#argument#}",

        semantic: {
            type: "function",
            values: {
                name: "sqrt"
            }
        }
    },

    nthRoot: {
        children: {
            index: {
                renderAs: "sequence",
                convertAs: "sequence",
                cursor: { order: 1 },
                placeholder: PLACEHOLDER_ID.ROOT_INDEX
            },

            content: {
                renderAs: "sequence",
                convertAs: "sequence",
                cursor: {
                    order: 2
                },
                placeholder: PLACEHOLDER_ID.RADICAND
            }
        },

        render: "\\sqrt[#index#]{#content#}",

        semantic: {
            type: "nthRoot"
        }
    },
    fraction: {
        children: {
            numerator: {
                renderAs: "sequence",
                convertAs: "sequence",
                cursor: { order: 1 },
                placeholder: PLACEHOLDER_ID.DIVIDEND
            },

            denominator: {
                renderAs: "sequence",
                convertAs: "sequence",
                cursor: { order: 2 },
                placeholder: PLACEHOLDER_ID.DIVISOR
            }
        },

        render: "\\frac{#numerator#}{#denominator#}",

        semantic: function(kbd, node) {
            return kbd.makeSemanticOperation("/", [
                kbd.semanticSequence(node.numerator) || { type: "missing" },
                kbd.semanticSequence(node.denominator) || { type: "missing" }
            ], [node.id]);
        }
    },

    simpleFraction: {
        children: {
            numerator: {
                renderAs: "sequence",
                convertAs: "sequence",
                cursor: { order: 1 },
                placeholder: PLACEHOLDER_ID.NUMERATOR
            },

            denominator: {
                renderAs: "sequence",
                convertAs: "sequence",
                cursor: { order: 2 },
                placeholder: PLACEHOLDER_ID.DENOMINATOR
            }
        },

        render: "\\frac{#numerator#}{#denominator#}",

        semantic: function(kbd, node) {
            return {
                type: "simpleFraction",
                numerator: kbd.semanticSequence(node.numerator),
                denominator: kbd.semanticSequence(node.denominator)
            };
        }
    },

    mixedFraction: {
        children: {
            whole: {
                renderAs: "node",
                convertAs: "node",
                cursor: { order: 1 }
            },

            numerator: {
                renderAs: "sequence",
                convertAs: "sequence",
                cursor: { order: 2 },
                placeholder: PLACEHOLDER_ID.NUMERATOR
            },

            denominator: {
                renderAs: "sequence",
                convertAs: "sequence",
                cursor: { order: 3 },
                placeholder: PLACEHOLDER_ID.DENOMINATOR
            }
        },

        render: "#whole#\\frac{#numerator#}{#denominator#}",

        semantic: function(kbd, node) {
            return {
                type: "mixedFraction",
                whole: kbd.semanticNode(node.whole),
                numerator: kbd.semanticSequence(node.numerator),
                denominator: kbd.semanticSequence(node.denominator)
            };
        }
    },

    indexedVariable: {
        children: {
            variable: {
                renderAs: "node",
                convertAs: "node",
                cursor: { order: 1 }
            },

            subscript: {
                renderAs: "sequence",
                convertAs: "sequence",
                cursor: { order: 2 },
                placeholder: PLACEHOLDER_ID.SUBSCRIPT
            }
        },

        render: "#variable#_{\\scriptscriptstyle #subscript#}",

        semantic: {
            type: "indexedVariable"
        }
    },

    logWithBase: {
        children: {
            base: {
                renderAs: "sequence",
                convertAs: "sequence",
                cursor: { order: 1 },
                placeholder: PLACEHOLDER_ID.LOG_BASE
            },

            argument: {
                renderAs: "sequence",
                convertAs: "sequence",
                cursor: { order: 2 },
                placeholder: PLACEHOLDER_ID.FUNCTION_ARGUMENT
            }
        },

        render: "\\log_{#base#}\\left(#argument#\\right)",

        semantic: {
            type: "function",
            values: {
                name: "log"
            }
        }
    },

    absolute: {
        children: {
            argument: {
                renderAs: "sequence",
                convertAs: "sequence",
                cursor: { order: 1 },
                placeholder: PLACEHOLDER_ID.ABSOLUTE_CONTENT
            }
        },

        render: "\\left|#argument#\\right|",

        semantic: {
            type: "function",
            values: {
                name: "abs"
            }
        }
    },

    vector: {
        children: {
            name: {
                nodeType: "variableName",
                renderAs: "node",
                convertAs: "node",
                cursor: { order: 1 }
            }
        },

        render: function(kbd, node, editing) {
            let seq = node.name.variable;
            let point = seq.items[0];

            /*
             * u_{n+1}: the arrow (underline) over the letter only, the index after it - \vec{u}_{n+1}, not a short arrow
             * over the middle of u_{n+1} (2026-10-25, the user). The cursor places of the name kept: before u, after the index.
             */
            if (seq.items.length === 1 && point.type === "indexedVariable" && !node.name.subscript) {
                let cursor = function (offset) { return editing ? kbd.cursorLatexForSequence(seq, offset) : ""; };
                let mark = node.notation === "underline" ? "\\underline{" : "\\vec{";

                return mark + cursor(0) + kbd.renderNode(point.variable, editing) + "}" +
                    "_{\\scriptscriptstyle " + kbd.renderSequence(point.subscript, editing, !editing) + "}" + cursor(1);
            }

            let name = kbd.renderNode(node.name, editing);

            if (node.notation === "underline") return "\\underline{" + name + "}";

            /* AB, A_1B_2: the arrow spans the whole name; a single letter keeps the short \vec arrow */
            return node.name.variable.items.length > 1
                ? "\\overrightarrow{" + name + "}"
                : "\\vec{" + name + "}";
        },

        /* notation (arrow / underline) is display only - not part of the semantic value */
        semantic: {
            type: "vector"
        }
    },
    conjugate: {
        children: {
            argument: {
                renderAs: "sequence",
                convertAs: "sequence",
                cursor: { order: 1 },
                placeholder:
                    PLACEHOLDER_ID.CONJUGATE_CONTENT
            }
        },

        render: "\\overline{#argument#}",

        semantic: {
            type: "conjugate"
        }
    },
    variableName: {
        children: {
            variable: {
                renderAs: "sequence",
                convertAs: "sequence",
                syntax: "variableNamePart",
                cursor: { order: 1 },
                placeholder: function(node, kbd) {
                    let parentInfo = kbd.findParent(kbd.editorAST, node.id);

                    if (parentInfo && parentInfo.parent && parentInfo.parent.type === "namedFunction") {
                        return PLACEHOLDER_ID.FUNCTION_NAME;
                    }

                    return PLACEHOLDER_ID.VECTOR_NAME;
                }
            },

            subscript: {
                renderAs: "sequence",
                convertAs: "sequence",
                syntax: "subscript",
                optional: true,
                cursor: { order: 2 },
                placeholder: PLACEHOLDER_ID.SUBSCRIPT
            }
        },

        render: function(kbd, node, editing) {
        let name = kbd.renderSequence( node.variable, editing, !editing);

        if (!node.subscript) {
            return name;
        }

        return name + "_{\\scriptscriptstyle " + kbd.renderSequence( node.subscript, editing, !editing ) + "}";
        },

        /*
         * name of a vector / named function: the typed characters joined, e.g. "AB", "f", "v2".
         * A vector name of two letters also lists its points, each with its own index:
         * A_1B_2 -> name "AB", points [A_1, B_2]. A single indexed point u_1 -> name "u", subscript 1.
         */
        semantic: function(kbd, node) {
            let name = "";
            let points = [];
            let i;
            let item;
            let letter;
            let text;

            for (i = 0; i < node.variable.items.length; i += 1) {
                item = node.variable.items[i];
                letter = item.type === "indexedVariable" ? item.variable : item;
                text = letter.type === "variable" ? letter.name : (letter.text || "");

                name += text;
                points.push({
                    type: "variableName",
                    name: text,
                    subscript: item.type === "indexedVariable" ? kbd.semanticSequence(item.subscript) : null,
                    isLetter: /^[^0-9]$/.test(text)
                });
            }

            let result = {
                type: "variableName",
                name: name,
                subscript: node.subscript ? kbd.semanticSequence(node.subscript) : null
            };

            if (!kbd.isVectorNameSequence(node.variable)) return result;

            if (points.length === 1 && points[0].subscript) {
                result.subscript = points[0].subscript;
            } else if (points.length === 2 && points[0].isLetter && points[1].isLetter) {
                result.points = points.map(function (point) {
                    return { type: "variableName", name: point.name, subscript: point.subscript };
                });
            }

            return result;
        }
    },
    scientific: {
        children: {
            coefficient: {
                renderAs: "node",
                convertAs: "node",
                cursor: {
                    order: 1
                }
            },

            exponent: {
                renderAs: "sequence",
                convertAs: "sequence",
                cursor: { order: 2 },
                placeholder: PLACEHOLDER_ID.SCIENTIFIC_EXPONENT
            }
        },

        /*
         * Condensed so the number reads as one unit, with the same tightness
         * at every size: {\times} is an ordinary symbol (TeX adds no space
         * around it), and \mkern-2mu pulls each side in, scaled to the size.
         * (The previous "\!\!\times\!\!" relied on the binary-operator space,
         * which TeX drops in fractions, so the × overlapped there.)
         */
        render: "#coefficient#\\mkern-2mu{\\times}\\mkern-2mu10^{#exponent#}",

        semantic: {
            type: "scientific"
        }
    },
    factorial: {
        children: {
            value: {
                renderAs: "node",
                convertAs: "node"
            }
        },

        render: "#value#!",

        semantic: {
            type: "factorial"
        }
    },

    degree: {
        children: {
            value: {
                renderAs: "node",
                convertAs: "node"
            }
        },

        render: "#value#^{\\circ}",

        semantic: {
            type: "degree"
        }
    },

    percent: {
        children: {
            value: {
                renderAs: "node",
                convertAs: "node"
            }
        },

        render: "#value#\\%",

        semantic: {
            type: "percent"
        }
    },

    /* --------------------------------------------------------
       Structures requiring rendering logic
       -------------------------------------------------------- */

    power: {
        children: {
            base: {
                renderAs: "node",
                convertAs: "node",
                cursor: {
                    order: 1,
                    condition: function(node) {
                        return !node.fixedExponent;
                    }
                }
            },

            exponent: {
                optional: true,
                renderAs: "sequence",
                convertAs: "sequence",
                cursor: {
                    order: 2,
                    condition: function(node) {
                        return !node.fixedExponent;
                    }
                },
                placeholder: PLACEHOLDER_ID.EXPONENT
            }
        },

        render: function(kbd, node, editing) {

            if (node.fixedExponent) {
                return "{" + kbd.renderNode(node.base, editing) + "}^{" + node.fixedExponent + "}";
            }

            if (node.base && node.base.type === "function" && !node.base.inverseBase) {

                return node.base.latexName +
                    "^{" +
                    kbd.renderSequence(node.exponent, editing) +
                    "}\\left(" + kbd.renderSequence(node.base.argument, editing) + "\\right)";
            }

            return "{" + kbd.renderNode(node.base, editing) + "}^{" + kbd.renderSequence(node.exponent, editing) + "}";
        },

        semantic: function(kbd, node) {
            let exponent = node.fixedExponent
                ? { type: "number", value: node.fixedExponent }
                : kbd.semanticSequence(node.exponent) || { type: "missing" };

            return kbd.makeSemanticOperation("^", [kbd.semanticNode(node.base), exponent], [node.id]);
        }
    },

    function: {
        children: {
            superscript: {
                optional: true,
                renderAs: "sequence",
                cursor: {
                    order: 1
                },
                placeholder: PLACEHOLDER_ID.EXPONENT
            },

            argument: {
                renderAs: "sequence",
                convertAs: "sequence",
                cursor: {
                    order: 2
                },
                placeholder: PLACEHOLDER_ID.FUNCTION_ARGUMENT
            }
        },

        render: function(kbd, node, editing) {

            if (node.inverseBase) {
                return node.inverseBase + "^{-1}\\left(" + kbd.renderSequence(node.argument, editing) + "\\right)";
            }

            return node.latexName + "\\left(" + kbd.renderSequence(node.argument, editing) + "\\right)";
        },

        semantic: {
            type: "function",
            copy: {
                name: "name"
            }
        }
    },

namedFunction: {
    children: {
        name: {
            nodeType: "variableName",
            renderAs: "node",
            convertAs: "node",
            cursor: {
                order: 1
            },
            placeholder: PLACEHOLDER_ID.FUNCTION_NAME
        },

        superscript: {
            optional: true,
            renderAs: "sequence",
            convertAs: "sequence",
            cursor: {
                order: 2
            },
            placeholder: PLACEHOLDER_ID.EXPONENT
        },

        argument: {
            renderAs: "sequence",
            convertAs: "sequence",
            cursor: {
                order: 3
            },
            placeholder: PLACEHOLDER_ID.FUNCTION_ARGUMENT
        }
    },

render: function(kbd, node, editing) {
    let modifier = "";

    if (node.inverseFunction) {
        modifier = "^{-1}";
    } else if (node.primeOrder > 0) {
        modifier = new Array(node.primeOrder + 1).join("'");
    }

    let context = null;

    if (editing) {
        context = kbd.getNamedFunctionCursorContext();
    }

    let cursorAfterName = context && context.functionNode === node && context.state === "AFTER_NAME";

    let name;

    if (cursorAfterName) {
        name = kbd.renderNode(node.name, false);
    } else {
        name = kbd.renderNode(node.name, editing);
    }

    let result = name + modifier;

    if (cursorAfterName) {
        result += kbd.cursorMarkerLatex();
    }

    result += "\\left(" + kbd.renderSequence(node.argument, editing) + "\\right)";
    return result;
},
    semantic: function(kbd, node) {
        return {
            type: "namedFunction",
            name: kbd.semanticNode(node.name),
            primeOrder: node.primeOrder || 0,
            inverseFunction: !!node.inverseFunction,
            superscript: node.superscript ? kbd.semanticSequence(node.superscript) : null,
            argument: kbd.semanticSequence(node.argument)
        };
    }
},
    integral: {
        children: {
            lower: {
                renderAs: "sequence",
                convertAs: "sequence",
                cursor: { order: 1 },
                placeholder:
                    PLACEHOLDER_ID.LOWER_BOUND
            },

            upper: {
                renderAs: "sequence",
                convertAs: "sequence",
                cursor: { order: 2 },
                placeholder:
                    PLACEHOLDER_ID.UPPER_BOUND
            },

            integrand: {
                renderAs: "sequence",
                convertAs: "sequence",
                cursor: { order: 3 },
                placeholder:
                    PLACEHOLDER_ID.INTEGRAND
            },

            variable: {
                renderAs: "sequence",
                convertAs: "sequence",
                cursor: {
                    order: 4,
                    condition: function(node, kbd) {
                        return !kbd.config.fixedCalculusVariable;
                    }
                },
                placeholder: PLACEHOLDER_ID.INTEGRATION_VARIABLE
            }
        },

        render: function(kbd, node, editing) {
            let lower = kbd.renderSequence(node.lower, editing);
            let upper = kbd.renderSequence(node.upper, editing);

            if (!editing && node.lower.items.length === 0 && node.upper.items.length === 0) {

                return "\\int " +
                    kbd.renderSequence(node.integrand, editing) + "\\,d" + kbd.renderSequence(node.variable, editing);
            }

            return "\\int_{" +
                lower +
                "}^{" +
                upper +
                "}" + kbd.renderSequence(node.integrand, editing) + "\\,d" + kbd.renderSequence(node.variable, editing);
        },
        semantic: {
        type: "integral"
    }
    },

    evaluation: {
        children: {
            base: {
                renderAs: "node",
                convertAs: "node",
                cursor: { order: 1 }
            },

            lower: {
                renderAs: "sequence",
                convertAs: "sequence",
                cursor: { order: 2 },
                placeholder: PLACEHOLDER_ID.LOWER_BOUND
            },

            upper: {
                renderAs: "sequence",
                convertAs: "sequence",
                cursor: { order: 3 },
                placeholder: PLACEHOLDER_ID.UPPER_BOUND
            }
        },

        /* fixed \bigg| spans from the bottom of the lower bound to the top of the upper bound
           (MathJax does not stretch \right| over a \vphantom) */
        render: "#base#\\bigg|_{#lower#}^{#upper#}",

        semantic: {
            type: "evaluation"
        }
    },

    indexedOperator: {
        children: {
        indexVariable: {
            renderAs: "sequence",
            convertAs: "sequence",
            cursor: { order: 1 },
            placeholder:
                PLACEHOLDER_ID.INDEX_VARIABLE
        },

        start: {
            renderAs: "sequence",
            convertAs: "sequence",
            cursor: { order: 2 },
            placeholder:
                PLACEHOLDER_ID.START_VALUE
        },

        end: {
            renderAs: "sequence",
            convertAs: "sequence",
            cursor: { order: 3 },
            placeholder:
                PLACEHOLDER_ID.END_VALUE
        },

        body: {
            renderAs: "sequence",
            convertAs: "sequence",
            cursor: { order: 4 },

            placeholder: function(node) {
                return node.operator === "product"
                    ? PLACEHOLDER_ID.PRODUCT_BODY
                    : PLACEHOLDER_ID.SUM_BODY;
            }
        }
    },

        render: function(kbd, node, editing) {

            return (node.operator === "sum" ? "\\sum" : "\\prod") +
                "_{" +
                kbd.renderSequence(node.indexVariable, editing) +
                "=" +
                kbd.renderSequence(node.start, editing) +
                "}^{" + kbd.renderSequence(node.end, editing) + "}" + kbd.renderSequence(node.body, editing);
        },
        semantic: {
            typeFromProperty: "operator"
        }
    },

   limit: {
    children: {
        variable: {
            renderAs: "sequence",
            convertAs: "sequence",
            cursor: { order: 1 },
            placeholder: PLACEHOLDER_ID.LIMIT_VARIABLE
        },

        target: {
            renderAs: "sequence",
            convertAs: "sequence",
            cursor: { order: 2 },
            placeholder: PLACEHOLDER_ID.LIMIT_TARGET
        },

        direction: {
            renderAs: "sequence",
            convertAs: "sequence",
            cursor: { order: 3 },
            placeholder: PLACEHOLDER_ID.LIMIT_DIRECTION
        },

        body: {
            renderAs: "sequence",
            convertAs: "sequence",
            cursor: { order: 4 },
            placeholder: PLACEHOLDER_ID.LIMIT_BODY
        }
    },

    render: function(kbd, node, editing) {
        let direction = kbd.renderSequence(node.direction, editing);

        return "\\lim_{" +
            kbd.renderSequence(node.variable, editing) +
            "\\to {" +
            kbd.renderSequence(node.target, editing) +
            "}" + (direction ? "^{" + direction + "}" : "") + "}" + kbd.renderSequence(node.body, editing);
    },

    semantic: {
        type: "limit"
    }
},

    derivative: {
        children: {
            variable: {
                renderAs: "sequence",
                convertAs: "sequence",
                cursor: {
                    order: 1,
                    condition: function(node, kbd) {
                        return !( node.kind == "ordinary" && kbd.config.fixedCalculusVariable );
                    }
                },
                placeholder: PLACEHOLDER_ID.DERIVATIVE_VARIABLE
            },

            expression: {
                renderAs: "sequence",
                convertAs: "sequence",
                cursor: { order: 2 },
                placeholder: PLACEHOLDER_ID.DERIVATIVE_EXPRESSION
            }
        },

        render: function(kbd, node, editing) {
            return kbd.renderDerivative(node, editing);
        },

        semantic: {
            type: "derivative",
            copy: {
                kind: "kind",
                order: "order"
            }
        }
    },

    prime: {
        children: {
            value: {
                renderAs: "node",
                convertAs: "node"
            }
        },

        render: function(kbd, node, editing) {
            return kbd.renderNode(node.value, editing) + new Array(node.order + 1).join("'");
        },

        semantic: {
            type: "prime",
            copy: {
                order: "order"
            }
        }
    }
};

let FIXED_EXPONENT_KEYS = [
    { id: "square", latex: "x^2", title: "Square", exponent: "2" },
    { id: "reciprocal", latex: "x^{-1}", title: "Reciprocal", exponent: "-1" }
];
let COMMA_SYMBOL = {
                id: "comma",
                operator: ",",
                latex: ",\\,",
                title: "Comma",
                type: "separator"
            };

let SYMBOL_GROUPS = {
    general: {
    title: "General",
    enabledBy: "general",
        symbols: [
            {
                id: "infinity",
                latex: "\\infty ",
                title: "Infinity",
                type: "symbol"
            },
            {
                id: "factorial",
                latex: "!",
                title: "Factorial",
                type: "postfix",
                action: "factorial"
            },
            {
                id: "percent",
                latex: "\\%",
                title: "Percent",
                type: "postfix",
                action: "percent"
            },
            {
                id: "emptyset",
                latex: "\\emptyset ",
                title: "empty set",
                type: "symbol"
            },
            {
                id: "approximate",
                latex: "\\approx ",
                title: "Approximately equal",
                type: "operator",
                op: "approximate"
            },
            {
                id: "plusMinus",
                latex: "\\pm ",
                title: "Plus or minus",
                type: "operator",
                op: "plusMinus"
            },
            {
                id: "minusPlus",
                latex: "\\mp ",
                title: "Minus or plus",
                type: "operator",
                op: "minusPlus"
            },
            {
                id: "naturalNumbers",
                latex: "\\mathbb{N} ",
                title: "Natural numbers",
                type: "symbol"
            },
            {
                id: "integers",
                latex: "\\mathbb{Z} ",
                title: "Integers",
                type: "symbol"
            },
            {
                id: "rationalNumbers",
                latex: "\\mathbb{Q} ",
                title: "Rational numbers",
                type: "symbol"
            },
            {
                id: "realNumbers",
                latex: "\\mathbb{R} ",
                title: "Real numbers",
                type: "symbol"
            },
            {
                id: "complexNumbers",
                latex: "\\mathbb{C} ",
                title: "Complex numbers",
                type: "symbol"
            }
        ]
    },
    relations: {
        title: "Relations",
        enabledBy: "relations",
        symbols: [
            {
                id: "less",
                latex: "<",
                title: "Less than",
                type: "operator",
                op: "less"
            },
            {
                id: "lessEqual",
                latex: "\\le ",
                title: "Less than or equal",
                type: "operator",
                op: "lessEqual"
            },
            {
                id: "greater",
                latex: ">",
                title: "Greater than",
                type: "operator",
                op: "greater"
            },
            {
                id: "greaterEqual",
                latex: "\\ge ",
                title: "Greater than or equal",
                type: "operator",
                op: "greaterEqual"
            },
            {
                id: "notEqual",
                latex: "\\ne ",
                title: "Not equal",
                type: "operator",
                op: "notEqual"
            }
        ]
    },

    logic: {
        title: "Logic",
        enabledBy: "logic",
        symbols: [
            /* and / or: the label and the drawing follow config.logicNotation (logicLatex) */
            {
                id: "and",
                latex: "\\land ",
                title: "And (both)",
                type: "operator",
                op: "and"
            },
            {
                id: "or",
                latex: "\\lor ",
                title: "Or",
                type: "operator",
                op: "or"
            },
            {
                id: "forall",
                latex: "\\forall ",
                title: "For all",
                type: "symbol"
            },
            {
                id: "exists",
                latex: "\\exists ",
                title: "Exists",
                type: "symbol"
            },
            {
                id: "memberOf",
                latex: "\\in ",
                title: "Member of",
                type: "operator",
                op: "memberOf"
            },
            {
                id: "notMemberOf",
                latex: "\\notin ",
                title: "Not a member of",
                type: "operator",
                op: "notMemberOf"
            },
            {
                id: "implies",
                latex: "\\Rightarrow ",
                title: "Implies",
                type: "symbol",
                operator: "implies"
            }
        ]
    },

    geometry: {
        title: "Geometry",
        enabledBy: "geometry",
        symbols: [
            {
                id: "degree",
                latex: "^{\\circ}",
                title: "Degrees",
                type: "postfix",
                action: "degree"
            },
            {
                id: "angle",
                latex: "\\measuredangle ",
                title: "Angle",
                type: "symbol"
            },
            {
                id: "triangle",
                latex: "\\triangle ",
                title: "Triangle",
                type: "symbol"
            },
            {
                id: "congruent",
                latex: "\\cong ",
                title: "Congruent ",
                type: "operator",
                op: "congruent"
            },
            {
                id: "similar",
                latex: "\\sim ",
                title: "Similar",
                type: "operator",
                op: "similar"
            },
            {
                id: "parallel",
                latex: "\\parallel ",
                title: "Parallel",
                type: "operator",
                op: "parallel"
            },
            {
                id: "perpendicular",
                latex: "\\perp ",
                title: "Perpendicular",
                type: "operator",
                op: "perpendicular"
            }
        ]
    }
};

let SYNTAX_RULES = {
    expression: { allow: ["digit","decimal","variable","constant","plus","minus",
        "additive","multiply","divide","relation","group","sqrt","nthRoot",
        "fixedExponent","power","simpleFraction","function","namedFunction",
        "integral","evaluation","sum","product","limit","derivative","absolute","scientific","postfix",
        "symbol","subscript", "set", "vector", "conjugate"],
        valueType: VALUE_TYPE.ALGEBRAIC,
        implicitMultiply: true
    },
    parenthesesContent: {
        allow: [
            "digit","decimal","variable","constant","plus","minus",
            "additive","multiply","divide","relation","group","sqrt","nthRoot",
            "fixedExponent","power","simpleFraction","function","namedFunction",
            "integral","evaluation","sum","product","limit","derivative","absolute","scientific",
            "postfix","symbol","subscript","comma","set","vector","conjugate"
        ],
        valueType: VALUE_TYPE.ALGEBRAIC,
        implicitMultiply: true
    },

    /*
     * autoExit: a not-allowed action typed after the slot has content moves to
     * the next slot / out of the structure and is applied there (see syntaxAllows).
     * autoExitExcept: actions that are just ignored instead (3/4. makes no sense).
     */
    natural: { allow: ["digit"],
        valueType: VALUE_TYPE.NATURAL,
        autoExit: true,
        autoExitExcept: ["decimal"]
     },
    setContent: { allow: ["comma", "digit","decimal","variable","constant","plus","minus","additive",
        "multiply","divide","group","sqrt","nthRoot","fixedExponent","power","simpleFraction","function",
        "namedFunction","absolute","scientific","postfix","symbol","subscript","comma","vector"],
        valueType: VALUE_TYPE.ALGEBRAIC, 
        implicitMultiply: true
    },
    functionName: {
        allow: ["variable", "digit", "postfix", "fixedExponent"],
        maxChars: 8,
        valueType: VALUE_TYPE.IDENTIFIER,
        validate: function(kbd, action) {
            let seq = kbd.currentOrContainingSequence();
            if (!seq || seq.syntax !== "functionName") return false;

            if (action === "variable" || action === "digit") {
                return seq.items.length < SYNTAX_RULES.functionName.maxChars;
            }

            if (action === "postfix" || action === "fixedExponent") {
                return seq.items.length > 0;
            }

            return false;
        }
    },
    vectorName: {
        allow: ["variable", "subscript"],
        maxItems: 2,
        autoAdvanceWhenFull: true,
        valueType: VALUE_TYPE.IDENTIFIER,

        validate: function(kbd, action) {
            let seq = kbd.currentSequence();

            if (!seq) return false;

            if (action === "variable") {
                return seq.items.length === 0 || (seq.items.length === 1 && seq.items[0].type === "variable");
            }

            if (action === "subscript") {
                return seq.items.length === 1 && seq.items[0].type === "variable";
            }

            return false;
        }
    },
    variableOnly: {
        allow: ["variable"],
        maxChars: 1,
        autoAdvance: true,
        valueType: VALUE_TYPE.VARIABLE,
        validate: function(kbd, action) {
            let seq = kbd.currentSequence();
            return action === "variable" && !!seq && seq.items.length === 0;
        }
    },
    variableNamePart: {
        allow: ["variable", "digit", "subscript"],
        maxChars: 2,
        autoAdvanceWhenFull: true,
        valueType: VALUE_TYPE.IDENTIFIER,

        validate: function(kbd, action) {
            let seq = kbd.currentOrContainingSequence();

            if (!seq) return false;
            if (action === "subscript") {
                return true;
            }
            if (action === "variable") {
                return true;
            }

            if (action === "digit") {
                return kbd.sequenceCharCount(seq) > 0;
            }

            return false;
        }
    },
    limitDirection: {
        allow: ["plus","minus"],
        autoAdvance: true,
        valueType: VALUE_TYPE.DIRECTION,
        validate: function(kbd, action) {
            let seq = kbd.currentSequence();
            return !!seq && seq.items.length === 0;
        }
    },

    signedInteger: {
        allow: ["digit","plus","minus"],
        valueType: VALUE_TYPE.INTEGER,
        autoExit: true,
        autoExitExcept: ["decimal"],
        validate: function(kbd, action) {
            if (action === "digit") return true;
            let seq = kbd.currentSequence();
            return !!seq && seq.items.length === 0;
        }
    },

    /*
     * A subscript in a subscript (E_{K_A}, 4.5.0): only with config.subscriptLevels > 1, up to that many levels, and
     * not in a vector's point index (A_1B_2 - a letter there starts the next point).
     */
    subscript: { allow: ["digit","variable","plus","minus", "symbol", "comma", "subscript"],
        valueType: VALUE_TYPE.SUBSCRIPT,
        validate: function(kbd, action) {
            if (action !== "subscript") return true;
            if (kbd.vectorPointIndexContext()) return false;
            return kbd.subscriptDepth() < (Number(kbd.config.subscriptLevels) || 1);
        }
     },

    limitTarget: { allow: ["digit","decimal","variable","subscript", "constant","plus","minus","simpleFraction", "sqrt", 
        "nthRoot", "power", "fixedExponent"] }
};

let ACTION_RULES = {
    comma: {
        validate: function(kbd) {
            let previous = kbd.nodeBeforeCursor();

            if (!previous) return false;

            if (previous.type === "separator" && previous.separator === "comma") return false;

            return true;
        }
    }
};

let OPERATOR_DEFS = {
    "+": { actionType: "plus", latex: "+" },
    "-": { actionType: "minus", latex: "-" },
    "*": { actionType: "multiply", latexFromConfig: true },

    less: { actionType: "relation", latex: "<" },
    lessEqual: { actionType: "relation", latex: "\\le " },
    greater: { actionType: "relation", latex: ">" },
    greaterEqual: { actionType: "relation", latex: "\\ge " },
    notEqual: { actionType: "relation", latex: "\\ne " },

    approximate: { actionType: "relation", latex: "\\approx " },
    /* and / or join statements (x < 1 ∨ x > 4); drawn by logicLatex (config.logicNotation) */
    and: { actionType: "relation", latex: "\\land " },
    or: { actionType: "relation", latex: "\\lor " },
    memberOf: { actionType: "relation", latex: "\\in " },
    notMemberOf: { actionType: "relation", latex: "\\notin " },
    implies: { actionType: "relation", latex: "\\Rightarrow " },

    plusMinus: { actionType: "additive", latex: "\\pm " },
    minusPlus: { actionType: "additive", latex: "\\mp " },

    congruent: { actionType: "relation", latex: "\\cong " },
    similar: { actionType: "relation", latex: "\\sim " },
    parallel: { actionType: "relation", latex: "\\parallel " },
    perpendicular: { actionType: "relation", latex: "\\perp " }
};
let PHYSICAL_KEY_ACTIONS = {
    "Enter": [],
    " ": [],

    ",": ["insertSeparator", COMMA_SYMBOL],

    ".": "insertDecimal",
    "Decimal": "insertDecimal",

    "+": ["insertOperator", "+", true],
    "-": ["insertOperator", "-", true],

    "*": ["insertOperator", "*", true],
    "Multiply": ["insertOperator", "*", true],

    "/": "insertDivide",
    "Divide": "insertDivide",

    "=": "insertEquals",
    "^": "insertPower",
    "'": "applyPrime",
    "_": "insertSubscript",
    "|": "insertEvaluation",

    "!": ["insertPhysicalSymbol", "factorial"],
    "%": ["insertPhysicalSymbol", "percent"],

    "<": ["insertPhysicalRelation", "less"],
    ">": ["insertPhysicalRelation", "greater"],

    "Backspace": "deleteLeft",

    "ArrowLeft": ["moveCursor", -1],
    "ArrowRight": ["moveCursor", 1],

    "(": "insertGroup",
    "{": "insertSet"
};
MoodleMathKeyboard.prototype.handlePhysicalKey = function(event) {
    this.hidePlaceholderTooltip();

    if (this.config.readOnly) return;

    let target = event.target;
    let key = event.key;
    let handled = false;
    let action;
    let variable;

    /*
     * Do not interfere with browser/system shortcuts.
     *
     * Shift is intentionally NOT included here.
     * event.key already contains the shifted value:
     * Shift+8  -> "*"
     * Shift+=  -> "+"
     * Shift+A  -> "A"
     */
    if (event.ctrlKey || event.metaKey || event.altKey) { return;  }

    /*
     * Do not process typing intended for another editable field.
     */
    if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) { return; }

    /*
     * Digits
     */
    if (key >= "0" && key <= "9") {
        this.insertDigit(key);
        handled = true;
    }

    /*
     * Letters
     */
    else if (key.length === 1 && ((key >= "a" && key <= "z") || (key >= "A" && key <= "Z"))) {

        variable = this.findVariableForKey(key);

        /*
         * e and i typed are the constants, as the keys of the variables panel (2026-10-23): e always, i with
         * complexNumbers - not a variable named e or i (it looked the same and was graded as an unknown). A variable
         * the configuration names e or i explicitly still wins.
         */
        if (!variable && (key === "e" || (key === "i" && this.config.complexNumbers))) {
            this.insertConstant(key, key);
            handled = true;
        }

        else if (!variable && this.config.acceptLowercaseVariables) {

            variable = {
                id: key,
                label: key,
                latex: key
            };
        }

        if (variable) {
            this.insertVariable(variable, true);
            handled = true;
        }
    }

    /*
     * Data-driven physical-key actions.
     */
    else if (Object.prototype.hasOwnProperty.call(PHYSICAL_KEY_ACTIONS, key)) {
        action = PHYSICAL_KEY_ACTIONS[key];

        /*
         * [] means:
         * intercept the key but perform no keyboard action.
         *
         * Used for Enter and Space so they do not activate
         * a focused panel button.
         */
        if (Array.isArray(action)) {
            if (action.length > 0) {
                this[action[0]].apply(this, action.slice(1));
            }
        } else {
            this[action]();
        }

        handled = true;
    }

    /*
     * Do this once for every handled physical key.
     */
    if (handled) {
        event.preventDefault();

        if (this.displayContainer) {
            this.displayContainer.focus();
        }
    }
};
MoodleMathKeyboard.prototype.getLocalizedText = function(value) {
    if (typeof value === "string") {
        let translation = TOOLTIP_TEXT[value.trim()];
        return (translation && translation[this.config.language]) || value;
    }
    if (!value) return "";
    return value[this.config.language] || value.en || "";
};
MoodleMathKeyboard.prototype.getUnitName = function(unit) {
    if (!unit) return "";
    return unit[this.config.language] || unit.en || unit.value || "";
};
let UNIT_GROUPS = {
    measurements: {
        title: {
            en: "Measurements",
            he: "מדידות",
            ar: "القياسات"
        },

        groups: {
            length: {
                title: {
                    en: "Length",
                    he: "אורך",
                    ar: "الطول"
                },

                units: [
                    {
                        value: "mm",
                        scale: 0.001,
                        symbol: "mm",
                        latex: "\\mathrm{mm}",
                        en: "millimeter",
                        he: "מילימטר",
                        ar: "مليمتر"
                    },
                    {
                        value: "cm",
                        scale: 0.01,
                        symbol: "cm",
                        latex: "\\mathrm{cm}",
                        en: "centimeter",
                        he: "סנטימטר",
                        ar: "سنتيمتر"
                    },
                    {
                        value: "m",
                        scale: 1,
                        symbol: "m",
                        latex: "\\mathrm{m}",
                        en: "meter",
                        he: "מטר",
                        ar: "متر"
                    },
                    {
                        value: "km",
                        scale: 1000,
                        symbol: "km",
                        latex: "\\mathrm{km}",
                        en: "kilometer",
                        he: "קילומטר",
                        ar: "كيلومتر"
                    }
                ]
            },

            area: {
                title: {
                    en: "Area",
                    he: "שטח",
                    ar: "المساحة"
                },

                units: [
                    {
                        value: "cm^2",
                        scale: 0.0001,
                        symbol: "cm²",
                        latex: "\\mathrm{cm^2}",
                        en: "square centimeter",
                        he: "סנטימטר רבוע",
                        ar: "سنتيمتر مربع"
                    },
                    {
                        value: "m^2",
                        scale: 1,
                        symbol: "m²",
                        latex: "\\mathrm{m^2}",
                        en: "square meter",
                        he: "מטר רבוע",
                        ar: "متر مربع"
                    },
                    {
                        value: "km^2",
                        scale: 1000000,
                        symbol: "km²",
                        latex: "\\mathrm{km^2}",
                        en: "square kilometer",
                        he: "קילומטר רבוע",
                        ar: "كيلومتر مربع"
                    }
                ]
            },

            volume: {
                title: {
                    en: "Volume",
                    he: "נפח",
                    ar: "الحجم"
                },

                units: [
                    {
                        value: "cm^3",
                        scale: 0.000001,
                        symbol: "cm³",
                        latex: "\\mathrm{cm^3}",
                        en: "cubic centimeter",
                        he: "סנטימטר מעוקב",
                        ar: "سنتيمتر مكعب"
                    },
                    {
                        value: "m^3",
                        scale: 1,
                        symbol: "m³",
                        latex: "\\mathrm{m^3}",
                        en: "cubic meter",
                        he: "מטר מעוקב",
                        ar: "متر مكعب"
                    },
                    {
                        value: "L",
                        scale: 0.001,
                        symbol: "L",
                        latex: "\\mathrm{L}",
                        en: "liter",
                        he: "ליטר",
                        ar: "لتر"
                    }
                ]
            }
        }
    },

    motion: {
        title: {
            en: "Motion",
            he: "תנועה",
            ar: "الحركة"
        },

        groups: {
            time: {
                title: {
                    en: "Time",
                    he: "זמן",
                    ar: "الزمن"
                },

                units: [
                    {
                        value: "s",
                        scale: 1,
                        symbol: "s",
                        latex: "\\mathrm{s}",
                        en: "second",
                        he: "שנייה",
                        ar: "ثانية"
                    },
                    {
                        value: "min",
                        scale: 60,
                        symbol: "min",
                        latex: "\\mathrm{min}",
                        en: "minute",
                        he: "דקה",
                        ar: "دقيقة"
                    },
                    {
                        value: "h",
                        scale: 3600,
                        symbol: "h",
                        latex: "\\mathrm{h}",
                        en: "hour",
                        he: "שעה",
                        ar: "ساعة"
                    }
                ]
            },

            speed: {
                title: {
                    en: "Speed",
                    he: "מהירות",
                    ar: "السرعة"
                },

                units: [
                    {
                        value: "m/s",
                        scale: 1,
                        symbol: "m/s",
                        latex: "\\frac{\\mathrm{m}}{\\mathrm{s}}",
                        en: "meter per second",
                        he: "מטר לשנייה",
                        ar: "متر في الثانية"
                    },
                    {
                        value: "km/h",
                        scale: 1000 / 3600,
                        symbol: "km/h",
                        latex: "\\frac{\\mathrm{km}}{\\mathrm{h}}",
                        en: "kilometer per hour",
                        he: "קילומטר לשעה",
                        ar: "كيلومتر في الساعة"
                    }
                ]
            },

            acceleration: {
                title: {
                    en: "Acceleration",
                    he: "תאוצה",
                    ar: "التسارع"
                },

                units: [
                    {
                        value: "m/s^2",
                        scale: 1,
                        symbol: "m/s²",
                        latex: "\\frac{\\mathrm{m}}{\\mathrm{s^2}}",
                        en: "meter per second squared",
                        he: "מטר לשנייה בריבוע",
                        ar: "متر في الثانية المربعة"
                    }
                ]
            }
        }
    },

    mass: {
        title: {
            en: "Mass",
            he: "מסה",
            ar: "الكتلة"
        },

        groups: {
            mass: {
                title: {
                    en: "Mass",
                    he: "מסה",
                    ar: "الكتلة"
                },

                units: [
                    {
                        value: "g",
                        scale: 0.001,
                        symbol: "g",
                        latex: "\\mathrm{g}",
                        en: "gram",
                        he: "גרם",
                        ar: "غرام"
                    },
                    {
                        value: "kg",
                        scale: 1,
                        symbol: "kg",
                        latex: "\\mathrm{kg}",
                        en: "kilogram",
                        he: "קילוגרם",
                        ar: "كيلوغرام"
                    }
                ]
            }
        }
    },

    /*
     * 4.4.0: shown only when unitCategories names it or one of its groups ({ forceAndPressure: true }, { force: true },
     * { pressure: true }) - see isUnitGroupEnabled. Not named "pressure": a category name turns on all its groups, so
     * { pressure: true } shows the pressure units only. scale = in pascal (N for force). Middle school science: N/m²,
     * N/cm², Pa; weather maps hPa; atm, mmHg, bar for air, tyres and diving.
     */
    forceAndPressure: {
        title: {
            en: "Force and pressure",
            he: "כוח ולחץ",
            ar: "القوة والضغط"
        },

        groups: {
            force: {
                title: { en: "Force", he: "כוח", ar: "القوة" },

                units: [
                    { value: "N", scale: 1, symbol: "N", latex: "\\mathrm{N}", en: "newton", he: "ניוטון", ar: "نيوتن" }
                ]
            },

            pressure: {
                title: { en: "Pressure", he: "לחץ", ar: "الضغط" },

                units: [
                    { value: "Pa", scale: 1, symbol: "Pa", latex: "\\mathrm{Pa}", en: "pascal", he: "פסקל", ar: "باسكال" },
                    { value: "hPa", scale: 100, symbol: "hPa", latex: "\\mathrm{hPa}", en: "hectopascal", he: "הקטופסקל", ar: "هكتوباسكال" },
                    { value: "kPa", scale: 1000, symbol: "kPa", latex: "\\mathrm{kPa}", en: "kilopascal", he: "קילופסקל", ar: "كيلوباسكال" },
                    { value: "N/m^2", scale: 1, symbol: "N/m²", latex: "\\frac{\\mathrm{N}}{\\mathrm{m^2}}", en: "newton per square meter", he: "ניוטון למטר רבוע", ar: "نيوتن لكل متر مربع" },
                    { value: "N/cm^2", scale: 10000, symbol: "N/cm²", latex: "\\frac{\\mathrm{N}}{\\mathrm{cm^2}}", en: "newton per square centimeter", he: "ניוטון לסנטימטר רבוע", ar: "نيوتن لكل سنتيمتر مربع" },
                    { value: "atm", scale: 101325, symbol: "atm", latex: "\\mathrm{atm}", en: "atmosphere", he: "אטמוספרה", ar: "ضغط جوي" },
                    { value: "mmHg", scale: 133.322, symbol: "mmHg", latex: "\\mathrm{mmHg}", en: "millimeter of mercury", he: "מילימטר כספית", ar: "مليمتر زئبق" },
                    { value: "bar", scale: 100000, symbol: "bar", latex: "\\mathrm{bar}", en: "bar", he: "בר", ar: "بار" }
                ]
            }
        }
    }
};

/* ============================================================
   PANEL VISIBILITY
   ============================================================ */
MoodleMathKeyboard.prototype.openPanel = function (name) {
    let panel = this.panelElements[name];
    if (!panel) return;
    this.openPanels[name] = true;
    panel.style.display = "block";
    if (panel.getAttribute("data-math-typeset") !== "1") {
        this.typesetButtons(panel);
        panel.setAttribute("data-math-typeset", "1");
    }
};
MoodleMathKeyboard.prototype.closePanel = function (name) {
    if (!this.panelElements[name]) return;
    this.openPanels[name] = false;
    this.panelElements[name].style.display = "none";
};
MoodleMathKeyboard.prototype.togglePanel = function(name) {
    let panel = this.panelElements[name];
    if (!panel) return;

    let isOpen = this.openPanels[name];

    this.closeNonPersistentPanels(name);

    if (isOpen) {
        this.closePanel(name);
    } else {
        this.openPanel(name);
    }
};
/* ============================================================
   DEBUG
   ============================================================ */
MoodleMathKeyboard.prototype.buildDebugArea = function () {
    this.debugLatex = document.createElement("pre");
    this.debugLatex.style.direction = "ltr";
    this.debugLatex.style.textAlign = "left";
    this.debugLatex.style.border = "1px solid #ccc";
    this.debugLatex.style.padding = "5px";
    this.debugLatex.style.backgroundColor = "#fff";
    this.root.appendChild(this.debugLatex);
    this.debugAST = document.createElement("pre");
    this.debugAST.style.direction = "ltr";
    this.debugAST.style.textAlign = "left";
    this.debugAST.style.border = "1px solid #ccc";
    this.debugAST.style.padding = "5px";
    this.debugAST.style.backgroundColor = "#fff";
    this.debugAST.style.whiteSpace = "pre-wrap";
    this.root.appendChild(this.debugAST);
};
/* ============================================================
   RENDER
   ============================================================ */
MoodleMathKeyboard.prototype.render = function (ast) {
    let self = this;
    let editingLatex = this.getEditingDisplayLatex();
    let finalLatex = this.getLatex();

    if (this.caret) {
        this.caret.style.display = "none";
    }

    if (this.debugLatex) {
        this.debugLatex.textContent = "LaTeX: " + finalLatex;
    }

    if (this.debugAST) {
        this.debugAST.textContent =
            "Semantic AST:\n" +
            JSON.stringify(ast || this.getAST(), null, 2) +
            "\n\nEditor AST:\n" + JSON.stringify(this.getEditorAST(), null, 2);
    }

    if (!window.MathJax || !window.MathJax.typesetPromise) {
        return;
    }

    /* through the shared queue (see MATHJAX QUEUE): never at the same time as another typesetting */
    this.mathJaxPromise = queueMathJax(function () {
        if (window.MathJax.typesetClear) {
            window.MathJax.typesetClear([self.display]);
        }

        self.display.textContent = "\\(" + editingLatex + "\\)";

        return window.MathJax.typesetPromise([self.display]);
    }).then(function () {
          
        self.installPlaceholderTooltips();
        self.positionCaret();
    }).catch(function (error) {
        if (self.caret) {
            self.caret.style.display = "none";
        }

        self.display.textContent = editingLatex;
    });
};
/* ============================================================
   PUBLIC METHODS
   ============================================================ */
MoodleMathKeyboard.prototype.getValue = function () {
    return this.getLatex();
};
MoodleMathKeyboard.prototype.clear = function () {
    this.clearAll();
};
MoodleMathKeyboard.prototype.destroy = function () {
    if (this.physicalKeyHandler) {
        document.removeEventListener("keydown", this.physicalKeyHandler);
        this.physicalKeyHandler = null;
    }

    if (this.root && this.root.parentNode) {
        this.root.parentNode.removeChild(this.root);
    }
};
/*
 * The library version (MoodleMathKeyboard.version). 4.1.0 (2026-10-22): the MathJax queue, no cursor in getLatex(),
 * no button for an empty panel. 4.1.1 (2026-10-23): AC clears the unit too. 4.1.2: e and i typed on the computer
 * keyboard are the constants (as the panel keys), not variables. 4.1.3: a comma at the top level (x = 1, 5 - it was
 * dropped and the digits joined). 4.2.0: and / or keys in the Logic group, shown by config.logicNotation
 * ("symbols" ∧ ∨, "english" AND OR, "language" and/or, וגם/או, و/أو). 4.2.1: one arrow press per place (a number made two presses that did not move);
 * "=" splits the side at the cursor. 4.2.2 (2026-10-25): the structures panel in two groups - major (lim, ∫, F|ₐᵇ, Σ, Π,
 * derivatives) and minor (vectors, |x|, conjugate: the panel stays open after them). 4.2.3: a clicked key does not
 * keep the focus (it looked selected). 4.2.4: a key a vector's name cannot take leaves the vector (u⃗ + v⃗ with no →;
 * in a point index + / − stays only as index arithmetic: A_1 + B⃗, A_{n+1} + B⃗); the structures panel stays open when
 * another panel opens. 4.2.5: a one-point vector with an index has the arrow over the letter only: \vec{u}_{n+1}.
 * 4.2.6: a variable with a LaTeX command (latex: "\\Psi") shows as the symbol, not as its name.
 * 4.2.7 (2026-10-29): config.displayChars - the answer box's width in characters (empty: the whole width).
 * 4.2.8 (2026-10-30): < and > on the computer keyboard (when the Relations group is on).
 * 4.3.0 (2026-10-31): a click on the display puts the cursor at the place nearest the click (placeCursorAt).
 * 4.4.0 (2026-12-22): config.deltaVariables - Δx, Δt keys in the variables panel (one variable each, dx, dt); force
 * and pressure units (N, Pa, hPa, kPa, N/m², N/cm², atm, mmHg, bar), shown when unitCategories names them (force,
 * pressure or forceAndPressure). getAST(): a variable whose key's LaTeX is not its name carries it (latex: "\\Delta x",
 * "\\alpha") - for the feedback.
 * 4.5.0 (2026-12-22): config.subscriptLevels - a subscript in a subscript (E_{K_A}) with 2, one more level with 3;
 * 1 (the default) as before.
 */
MoodleMathKeyboard.version = "4.5.0";
window.MoodleMathKeyboard = MoodleMathKeyboard;
})();
