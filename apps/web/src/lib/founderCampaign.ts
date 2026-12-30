const folder = "/images/founder-hero";

export const founderCampaign = {
  tailored: { file: `${folder}/tailored-campaign.webp`, alt: "MR RAW420 founder in charcoal tailoring in a concrete passage." },
  coastal: { file: `${folder}/coastal-campaign.webp`, alt: "MR RAW420 founder in a black shirt and sunglasses on a coastal terrace." },
  cafe: { file: `${folder}/cafe-campaign.webp`, alt: "MR RAW420 founder in a black embroidered shirt and ivory trousers by a cobalt gallery wall." },
  heritage: { file: `${folder}/heritage-campaign.webp`, alt: "MR RAW420 founder in an ivory embroidered Panjabi in a terracotta courtyard." },
  library: { file: `${folder}/library-campaign.webp`, alt: "MR RAW420 founder in a dark green zip-front layer at a design museum." },
  light: { file: `${folder}/light-campaign.webp`, alt: "MR RAW420 founder in cream traditional wear at a tea garden pavilion." },
  evening: { file: `${folder}/evening-campaign.webp`, alt: "MR RAW420 founder in a dress shirt and dark tie at a hotel entrance after dusk." },
};

type CampaignPhoto = (typeof founderCampaign)[keyof typeof founderCampaign];

const byOriginalImage = new Map<string, CampaignPhoto>(
  Object.entries(founderCampaign).map(([id, photo]) => [`${folder}/${id}.webp`, photo]),
);

byOriginalImage.set("/images/founder-jackets.jpg", founderCampaign.tailored);
byOriginalImage.set("/images/founder-shirts.jpg", founderCampaign.evening);
byOriginalImage.set("/images/founder-panjabi.jpg", founderCampaign.heritage);
byOriginalImage.set("/images/founder-edit.jpg", founderCampaign.library);

export function getCampaignPhoto(imageUrl: string) {
  return byOriginalImage.get(imageUrl);
}

export function getCategoryVisual(imageUrl: string) {
  const campaign = byOriginalImage.get(imageUrl);
  if (campaign) {
    return {
      src: campaign.file,
      objectPositionClass: "object-[73%_18%]",
      isCampaign: true,
    };
  }
  return {
    src: imageUrl,
    objectPositionClass: "object-center",
    isCampaign: false,
  };
}
