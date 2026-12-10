import { ChevronRight } from 'lucide-react'

function Life() {
  
  const IMAGE_LIST = [
    ["/src/assets/wopo.webp", "I used to be good at this sport", 575, 384],
    ["/src/assets/merch.webp", "I designed this merch", 307, 384],
    ["/src/assets/catan.webp", "I play this", 285, 351],
    ["/src/assets/mtc.webp", "President of this club", 404, 384],
    ["/src/assets/favoritedrink.webp", "My favorite drink", 346, 384],
    ["/src/assets/onepiece.webp", "I'm fully caught up", 660, 371],
    ["/src/assets/syria.webp", "My origin", 624, 384],
    ["/src/assets/thaakat.webp", "I designed this merch", 384, 384],
    ["/src/assets/smash.webp", "I would probably beat you in this", 238, 384],
    ["/src/assets/muslim.webp", "I'm Muslim", 384, 384],
    ["/src/assets/turkish.webp", "I designed this tshirt", 431, 384],
    ["/src/assets/cat.webp", "My cat", 288, 384],
    ["/src/assets/chess.webp", "I play this sometimes", 384, 384],
  ] as const


  return (
    <div className="flex flex-col md:flex-row min-h-dvh md:items-stretch">
      <div className="">
        <div className="md:text-6xl text-3xl w-full text-center md:text-left px-5 changa-one-regular mt-5">My Life</div>
        <div className="flex flex-wrap gap-4 p-4">
          {IMAGE_LIST.map(([src, caption, width, height], index) => {
            const thumbnailWidth = Math.ceil(width * 160 / height)
            return (
              <div key={src} className="flex flex-col justify-center items-center">
                <img
                  width={width} height={height} alt="" decoding="async"
                  loading={index === 0 ? "eager" : "lazy"} fetchPriority={index === 0 ? "high" : undefined}
                  src={src} sizes={`${thumbnailWidth}px`}
                  srcSet={`${src.replace('/assets/', '/assets/thumbs/')} ${thumbnailWidth}w, ${src} ${width}w`}
                  className="h-40 w-auto object-contain"
                />
                <div>{caption}</div>
              </div>
            )
          })}
        </div>
      </div>
      <div className="flex w-full md:w-auto flex-1 md:flex-none">
        <a href="/" className="bg-red-400 md:w-70 w-full py-10 text-white text-xl font-bold flex justify-center items-center cursor-pointer"><span>Home</span><ChevronRight /></a>
      </div>
      {/* <div class="subtitle">This code was handcrafted without AI code/design</div> */}
    </div>
  )
}

export default Life
