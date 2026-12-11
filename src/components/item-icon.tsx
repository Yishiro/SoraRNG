import Image from 'next/image';
import type { PotionKind } from '../game/potions';
import { isShopItem, shopItemImage, type ShopItem } from '../game/shop-items';

const itemImages = {
  fragment: '/assets/items/fragment.png',
  rare: '/assets/items/potion-eclat-rare.png',
  holo: '/assets/items/potion-reflet-holographique.png',
  'roi-des-cartes': '/assets/items/elixir-roi-des-cartes.webp',
  prisme: '/assets/items/elixir-prisme.webp',
} as const;

export default function ItemIcon({
  kind,
  size = 20,
}: {
  kind: 'fragment' | PotionKind | ShopItem;
  size?: number;
}) {
  return (
    <Image
      alt=""
      className="game-item-icon"
      src={isShopItem(kind) ? shopItemImage(kind) : itemImages[kind]}
      width={size}
      height={size}
    />
  );
}
