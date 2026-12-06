/**
 * Labelled tomato-leaf reference gallery.
 *
 * Every image below was taken from a correctly labelled PlantVillage tomato
 * folder. The photos are teaching/reference examples only; the app never uses
 * them to make a prediction.
 *
 * CREDITS
 * -------
 * PlantVillage Dataset — David P. Hughes, Marcel Salathé and Christian Nansen
 * (2015), "An open access repository of images on plant health to enable the
 * development of mobile disease diagnostics through machine learning and
 * crowdsourcing", arXiv:1511.08060.
 * Image files: https://github.com/spMohanty/PlantVillage-Dataset/tree/master/raw/color
 * Dataset licence: CC BY-SA 3.0 (check the upstream repository for details).
 */

export const GALLERY_CREDITS = {
  title: 'PlantVillage Dataset',
  authors: 'Hughes, Salathé & Nansen (2015)',
  url: 'https://github.com/spMohanty/PlantVillage-Dataset/tree/master/raw/color',
  license: 'CC BY-SA 3.0',
};

export const GALLERY = [
  {
    slug: 'healthy',
    name: 'Healthy Tomato Leaf',
    canonical: 'Healthy',
    image: '/gallery/healthy.jpg',
    secondImage: '/gallery/healthy-2.jpg',
  },
  {
    slug: 'bacterial-spot',
    name: 'Bacterial Spot',
    canonical: 'Bacterial Spot',
    image: '/gallery/bacterial-spot.jpg',
    secondImage: '/gallery/bacterial-spot-2.jpg',
  },
  {
    slug: 'early-blight',
    name: 'Early Blight',
    canonical: 'Early Blight',
    image: '/gallery/early-blight.jpg',
    secondImage: '/gallery/early-blight-2.jpg',
  },
  {
    slug: 'late-blight',
    name: 'Late Blight',
    canonical: 'Late Blight',
    image: '/gallery/late-blight.jpg',
    secondImage: '/gallery/late-blight-2.jpg',
  },
  {
    slug: 'leaf-mold',
    name: 'Tomato Leaf Mold',
    canonical: 'Leaf Mold',
    image: '/gallery/leaf-mold.jpg',
    secondImage: '/gallery/leaf-mold-2.jpg',
  },
  {
    slug: 'septoria-leaf-spot',
    name: 'Septoria Leaf Spot',
    canonical: 'Septoria Leaf Spot',
    image: '/gallery/septoria-leaf-spot.jpg',
    secondImage: '/gallery/septoria-leaf-spot-2.jpg',
  },
  {
    slug: 'target-spot',
    name: 'Target Spot',
    canonical: 'Target Spot',
    image: '/gallery/target-spot.jpg',
    secondImage: '/gallery/target-spot-2.jpg',
  },
  {
    slug: 'spider-mites',
    name: 'Spider Mite Damage',
    canonical: 'Spider Mites',
    image: '/gallery/spider-mites.jpg',
    secondImage: '/gallery/spider-mites-2.jpg',
  },
  {
    slug: 'mosaic-virus',
    name: 'Tomato Mosaic Virus',
    canonical: 'Mosaic Virus',
    image: '/gallery/mosaic-virus.jpg',
    secondImage: '/gallery/mosaic-virus-2.jpg',
  },
  {
    slug: 'yellow-leaf-curl-virus',
    name: 'Tomato Yellow Leaf Curl Virus',
    canonical: 'Yellow Leaf Curl Virus',
    image: '/gallery/yellow-leaf-curl-virus.jpg',
    secondImage: '/gallery/yellow-leaf-curl-virus-2.jpg',
  },
];

export default GALLERY;
