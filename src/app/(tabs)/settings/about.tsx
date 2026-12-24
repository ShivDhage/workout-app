import { Linking } from 'react-native';

import { Button, Header, Panel, Screen } from '@/ui/controls';
import { Text } from '@/ui/text';

export default function AboutScreen() {
  return (
    <Screen>
      <Header title="About" />
      <Panel>
        <Text variant="name">Exercise data and photos</Text>
        <Text>
          From free-exercise-db by yuhonas, released under the Unlicense. The repository says the copyright of its
          photos is unconfirmed, so they are for personal use only.
        </Text>
        <Button
          label="Open the source"
          onPress={() => Linking.openURL('https://github.com/yuhonas/free-exercise-db')}
        />
      </Panel>
      <Panel>
        <Text variant="name">Also used</Text>
        <Text>
          Food: USDA FoodData Central, SR Legacy (public domain), and Open Food Facts for barcodes (Open Database
          License).
        </Text>
        <Text>
          Body map: react-native-body-highlighter (MIT). Fonts: Figtree and Barlow Condensed (Open Font License).
        </Text>
      </Panel>
    </Screen>
  );
}
