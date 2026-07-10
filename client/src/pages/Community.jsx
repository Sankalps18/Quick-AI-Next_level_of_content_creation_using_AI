import { useUser } from "@clerk/clerk-react"
import { dummyPublishedCreationData } from "../assets/assets"
import { useState } from "react"
import { Heart } from "lucide-react";


const Community = () => {
  const [creations, setCreations] = useState(() =>
    dummyPublishedCreationData.map((creation) => ({
      ...creation,
      likes: [...creation.likes],
    }))
  );
  const { user } = useUser();

  const imageLikeToggle = (id) => {
    if (!user) return;

    setCreations((prevCreations) =>
      prevCreations.map((creation) => {
        if (creation.id !== id) return creation;

        const isLiked = creation.likes.includes(user.id);
        return {
          ...creation,
          likes: isLiked
            ? creation.likes.filter((userId) => userId !== user.id)
            : [...creation.likes, user.id],
        };
      })
    );
  };

  return (
    <div className="flex-1 h-full flex flex-col gap-4 p-6">
        <h1 className="text-xl font-semibold text-slate-700">Creations</h1>
          <div className="bg-white h-full w-full rounded-xl overflow-y-scroll p-3">
          {creations.map((creation, index) => (
            <div key={creation.id || index} className="relative group inline-block p-3 w-full 
            sm:max-w-1/2 lg:max-w-1/3">
              <img src={creation.content} alt="creation" className="w-full h-full 
                object-cover rounded-lg"/>

              <div className="absolute bottom-3 top-3 right-3 left-3 flex gap-2 items-end justify-end group-hover:justify-between p-3 
              group-hover:bg-gradient-to-b from-transparent to-black/80 text-white rounded-lg">
                <p className="text-sm hidden group-hover:block">{creation.prompt}</p>
                <div className="flex gap-1 items-center">
                  <p>{creation.likes.length}</p>
                  <Heart onClick={() => imageLikeToggle(creation.id)}
                    className={`min-w-5 h-5 hover:scale-110 cursor-pointer ${
                      creation.likes.includes(user?.id)
                        ? "fill-red-500 text-red-600"
                        : "text-white"
                    }`}
                  />
                </div>
              </div>
            </div>
        ))}
          </div>
    </div>
  )
}

export default Community
