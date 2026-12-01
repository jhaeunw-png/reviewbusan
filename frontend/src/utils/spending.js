// Tourism spending is stored in thousand KRW. Keep API values unchanged.
export const spendingToWon = value => Number(value) * 1000;
export const spendingToManWon = value => Number(value) / 10;
export const spendingToEokWon = value => Number(value) / 100000;
