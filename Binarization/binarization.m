%% part 1
coins = imread("coins.png");
coinsThreshold =  80 / 255;

coinsBinarized = imbinarize(coins,coinsThreshold);

figure 
subplot(2,2,1)
imshow(coins);
title("Original Image")

subplot(2,2,2)
imhist(coins);
title("Histogram of Original Image")

subplot(2,2,3)
imshow(coinsBinarized);
title("manual binarization ")

%% part 2 

coinsThreshold2 = graythresh(coins);
coinsThreshold3 = clusterKittler(coins)/255;
coinsThreshold4 = entropyYen(coins)/255;
coinsBinarized2 = imbinarize(coins,coinsThreshold2);
coinsBinarized3 = imbinarize(coins,coinsThreshold3);
coinsBinarized4 = imbinarize(coins,coinsThreshold4);

figure
subplot(2,2,1)
imshow(coins);
title("Original Image")

subplot(2,2,2)
imshow(coinsBinarized2);
title("Otsu Binarization")

subplot(2,2,3)
imshow(coinsBinarized3);
title("Kittler binarization")

subplot(2,2,4)
imshow(coinsBinarized4);
title("Yen binarization ")
%% part 3
coins_grade = imread("coins_grad.png");
coins_gradeThreshold2 = graythresh(coins_grade);
coins_gradeThreshold3 = clusterKittler(coins_grade)/255;
coins_gradeThreshold4 = entropyYen(coins_grade)/255;
coins_gradeBinarized2 = imbinarize(coins_grade,coins_gradeThreshold2);
coins_gradeBinarized3 = imbinarize(coins_grade,coins_gradeThreshold3);
coins_gradeBinarized4 = imbinarize(coins_grade,coins_gradeThreshold4);

adaptedcoins_gradeThreshold2 = adaptthresh(coins_grade,coins_gradeThreshold2);
adaptedcoins_gradeThreshold3 = adaptthresh(coins_grade,coins_gradeThreshold3);
adaptedcoins_gradeThreshold4 = adaptthresh(coins_grade,coins_gradeThreshold4);
adaptedcoins_gradeBinarized2 = imbinarize(coins_grade,adaptedcoins_gradeThreshold2);
adaptedcoins_gradeBinarized3 = imbinarize(coins_grade,adaptedcoins_gradeThreshold3);
adaptedcoins_gradeBinarized4 = imbinarize(coins_grade,adaptedcoins_gradeThreshold4);

figure
subplot(2,2,1)
imshow(coins_grade);
title("Original Image")

subplot(2,2,2)
imshow(coins_gradeBinarized2);
title("Otsu Binarization")

subplot(2,2,3)
imshow(coins_gradeBinarized3);
title("Kittler binarization")

subplot(2,2,4)
imshow(coins_gradeBinarized4);
title("Yen binarization ")

figure
subplot(2,2,1)
imshow(coins_grade);
title("Original Image")

subplot(2,2,2)
imshow(adaptedcoins_gradeBinarized2);
title("Otsu Binarization")

subplot(2,2,3)
imshow(adaptedcoins_gradeBinarized3);
title("Kittler binarization")

subplot(2,2,4)
imshow(adaptedcoins_gradeBinarized4);
title("Yen binarization ")

%% part 4
bart = imread("bart.bmp");

figure
subplot(3,1,1)
imshow(bart,[])
title("Original Image")

subplot(3,1,2)
imhist(bart)
title("Histogram")


bartLowerThreshold = 94;
bartUpperThreshold = 150;
binaryImage = (bart >= bartLowerThreshold) & (bart <= bartUpperThreshold);


subplot(3, 1, 3);
imshow(binaryImage);
title('Binarized Image');



