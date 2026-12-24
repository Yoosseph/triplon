declare module '*/credits.yaml' {
  const credits: {
    photos: { location: string; author: string; licence: string; licence_url: string; source: string }[]
  }
  export default credits
}
