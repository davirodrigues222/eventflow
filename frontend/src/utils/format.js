export const formatDate = (iso) =>
  new Date(iso).toLocaleString('pt-BR', { dateStyle: 'medium', timeStyle: 'short' });

export const formatPrice = (price) => {
  const value = Number(price);
  return value === 0
    ? 'Gratuito'
    : value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
};
