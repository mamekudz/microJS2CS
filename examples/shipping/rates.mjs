// Inputs are finite whole grams and cents. A negative result means no quote.
export function ShippingCents(/*#double*/grams, /*#double*/subtotal, /*#bool*/express)/*#double*/ {
    if (grams <= 0 || grams > 20000 || subtotal < 0) {
        return -1;
    }
    let /*#double*/fee = 490;
    if (grams > 5000) {
        fee = 1290;
    } else if (grams > 1000) {
        fee = 790;
    }
    if (subtotal >= 7500 && grams <= 5000) {
        fee = 0;
    }
    if (express) {
        fee += 600;
    }
    return fee;
}

export const quotes = [
    // grams, subtotal in cents, express, expected shipping in cents
    [0, 9000, false, -1],
    [1, 0, false, 490],
    [1000, 7499, true, 1090],
    [1001, 7499, false, 790],
    [1001, 7500, false, 0],
    [5000, 7500, true, 600],
    [5000, 7499, true, 1390],
    [5001, 7500, false, 1290],
    [20000, 0, true, 1890],
    [20001, 7500, true, -1],
    [100, -1, false, -1]
];
